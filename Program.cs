using Application.Interfaces;
using Application.Services;
using Infrastructure.Repositories;
using Infrastructure.Services;
using Infrastructure.Storage;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.Text;
using Infrastructure.Persistence;
using Infrastructure.Hubs;
using Microsoft.AspNetCore.Authorization;
using Infrastructure.Authorization;
using Hangfire;
using Hangfire.PostgreSql;

var builder = WebApplication.CreateBuilder(args);

// Hangfire - PostgreSQL üzerinden zamanlanmış görevler
builder.Services.AddHangfire(configuration =>
    configuration
        .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
        .UseSimpleAssemblyNameTypeSerializer()
        .UseRecommendedSerializerSettings()
        .UsePostgreSqlStorage(options =>
            options.UseNpgsqlConnection(
                builder.Configuration.GetConnectionString("DefaultConnection")
            )
        )
);

builder.Services.AddHangfireServer();

// PostgreSQL bağlantısı
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        npgsqlOptions =>
            npgsqlOptions.MigrationsAssembly("SPM")
    ));

// Dependency Injection
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IUserRepository, UserRepository>();

builder.Services.AddScoped<IAssetService, AssetService>();
builder.Services.AddScoped<IAssetRepository, AssetRepository>();

builder.Services.AddScoped<IOrganizationRepository, OrganizationRepository>();
builder.Services.AddScoped<IOrganizationService, OrganizationService>();

builder.Services.AddScoped<IFindingService, FindingService>();
builder.Services.AddScoped<IFindingRepository, FindingRepository>();

builder.Services.AddScoped<
    IFindingStatusChangeRequestRepository,
    FindingStatusChangeRequestRepository>();

builder.Services.AddScoped<
    IFindingStatusChangeRequestService,
    FindingStatusChangeRequestService>();

builder.Services.AddScoped<IScanRunRepository, ScanRunRepository>();
builder.Services.AddScoped<IScanRunService, ScanRunService>();
builder.Services.AddScoped<ISarifExportService, SarifExportService>();

builder.Services.AddScoped<IAuditLogRepository, AuditLogRepository>();
builder.Services.AddScoped<IAuditLogService, AuditLogService>();

builder.Services.AddScoped<IRoleRepository, RoleRepository>();
builder.Services.AddScoped<IRoleService, RoleService>();

builder.Services.AddScoped<IFindingFingerprintService, FindingFingerprintService>();

builder.Services.AddScoped<IIntegrationRepository, IntegrationRepository>();
builder.Services.AddScoped<IIntegrationService, IntegrationService>();

builder.Services.AddScoped<IPermissionRepository, PermissionRepository>();

builder.Services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();

builder.Services.AddSingleton<KafkaScanProducer>();

builder.Services.AddScoped<
    ISbomGenerationMessageProducer,
    SbomGenerationMessageProducer>();

builder.Services.AddScoped<ISbomGenerationService, SbomGenerationService>();
builder.Services.AddScoped<ISbomRepository, SbomRepository>();
builder.Services.AddScoped<ISbomService, SbomService>();
builder.Services.AddScoped<ISbomStorage, LocalSbomStorage>();

builder.Services.AddTransient<ScheduledScanJob>();
builder.Services.AddHostedService<KafkaScanProgressConsumer>();

builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IJwtService, JwtService>();
builder.Services.AddScoped<IEmailService, EmailService>();

// JWT Authentication
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,

            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],

            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(
                    builder.Configuration["Jwt:Key"]!
                )
            )
        };

        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();

                context.Response.StatusCode = 401;
                context.Response.ContentType = "application/json";

                await context.Response.WriteAsJsonAsync(new
                {
                    message = "Bu işlemi gerçekleştirmek için giriş yapmanız gerekiyor."
                });
            },

            OnForbidden = async context =>
            {
                context.Response.StatusCode = 403;
                context.Response.ContentType = "application/json";

                await context.Response.WriteAsJsonAsync(new
                {
                    message = "Bu işlemi gerçekleştirmek için yetkiniz yok."
                });
            }
        };
    });

// Authorization
builder.Services.AddAuthorization();

builder.Services.AddSingleton<
    IAuthorizationPolicyProvider,
    PermissionPolicyProvider>();

// Controllers
builder.Services.AddControllers();
builder.Services.AddSignalR();

// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:3000")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// OpenAPI
builder.Services.AddOpenApi();

var app = builder.Build();

app.UseCors("Frontend");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseHangfireDashboard("/hangfire");

// Önce JWT doğrulanır.
app.UseAuthentication();

// Organizasyon aktiflik kontrolü
app.Use(async (context, next) =>
{
    // AllowAnonymous endpoint'leri organizasyon kontrolünden muaf tut.
    if (context.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() != null)
    {
        await next();
        return;
    }

    // Kimliği doğrulanmamış istekleri bu kontrol etkilemez.
    if (context.User.Identity?.IsAuthenticated != true)
    {
        await next();
        return;
    }

    // SuperAdmin organizasyona bağlı olmadığı için kontrol dışıdır.
    if (context.User.IsInRole("SuperAdmin"))
    {
        await next();
        return;
    }

    // JWT içerisinden kullanıcı ID'si alınır.
    var userIdClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    if (!int.TryParse(userIdClaim, out var userId))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new
        {
            message = "Kullanıcı bilgisi doğrulanamadı."
        });
        return;
    }

    // Kullanıcının güncel organizasyon bilgisi veritabanından alınır.
    var userRepository = context.RequestServices
        .GetRequiredService<IUserRepository>();

    var user = await userRepository.GetByIdAsync(userId);

    // Organizasyonu olmayan veya pasif organizasyona bağlı
    // kullanıcıların API erişimi engellenir.
    if (user?.Organization == null || !user.Organization.IsActive)
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(new
        {
            message = "Organizasyonunuz pasif durumda veya geçerli bir organizasyona bağlı değilsiniz."
        });
        return;
    }

    await next();
});

// Sonrasında rol ve permission kontrolleri yapılır.
app.UseAuthorization();

app.MapControllers();

app.MapHub<ScanProgressHub>("/hubs/scan-progress");

await app.RunAsync();
