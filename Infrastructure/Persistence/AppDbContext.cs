using Microsoft.EntityFrameworkCore;
using Domain.Entities;
using Application.Constants;
namespace Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users { get; set; }
    public DbSet<Organization> Organizations { get; set; }
    public DbSet<Role> Roles { get; set; }
    public DbSet<Permission> Permissions { get; set; }
    public DbSet<RolePermission> RolePermissions { get; set; }

    public DbSet<UserRole> UserRoles { get; set; }

    public DbSet<Asset> Assets { get; set; }

    public DbSet<Finding> Findings { get; set; }
    public DbSet<FindingTracking> FindingTrackings { get; set; }
    public DbSet<ScanRun> ScanRuns { get; set; }
    public DbSet<FindingStatusChangeRequest> FindingStatusChangeRequests { get; set; }
    public DbSet<AuditLog> AuditLogs { get; set; }
    public DbSet<ScheduledScan> ScheduledScans { get; set; }
    public DbSet<Sbom> Sboms { get; set; }
    public DbSet<Integration> Integrations { get; set; }
    public DbSet<IntegrationInstance> IntegrationInstances { get; set; }
    public DbSet<OrganizationIntegrationInstance> OrganizationIntegrationInstances { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Users
        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("users");

            entity.HasKey(u => u.Id);

            entity.Property(u => u.Id)
                .HasColumnName("id");

            entity.Property(u => u.FirstName)
                .HasColumnName("first_name")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(u => u.LastName)
                .HasColumnName("last_name")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(u => u.Email)
                .HasColumnName("email")
                .HasMaxLength(255)
                .IsRequired();

            entity.HasIndex(u => u.Email)
                .IsUnique();

            entity.Property(u => u.PasswordHash)
                .HasColumnName("password_hash")
                .IsRequired();

            entity.Property(u => u.PasswordResetToken)
                .HasColumnName("password_reset_token")
                .HasMaxLength(500);

            entity.Property(u => u.PasswordResetTokenExpiresAt)
                .HasColumnName("password_reset_token_expires_at");

            entity.Property(u => u.IsActive)
                .HasColumnName("is_active")
                .HasDefaultValue(true);

            entity.Property(u => u.CreatedAt)
                .HasColumnName("created_at");

            entity.Property(u => u.UpdatedAt)
                .HasColumnName("updated_at");

            entity.Property(u => u.OrganizationId)
                .HasColumnName("organization_id");

            entity.HasOne(u => u.Organization)
                .WithMany(o => o.Users)
                .HasForeignKey(u => u.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(u => u.OrganizationId);
        });

        // Organizations
        modelBuilder.Entity<Organization>(entity =>
        {
            entity.ToTable("organizations");

            entity.HasKey(o => o.Id);

            entity.Property(o => o.Id)
                .HasColumnName("id");

            entity.Property(o => o.Name)
                .HasColumnName("name")
                .HasMaxLength(200)
                .IsRequired();

            entity.HasIndex(o => o.Name)
                .IsUnique();

            entity.Property(o => o.Description)
                .HasColumnName("description")
                .HasMaxLength(1000);

            entity.Property(o => o.IsActive)
                .HasColumnName("is_active")
                .HasDefaultValue(true);

            entity.Property(o => o.CreatedAt)
                .HasColumnName("created_at");

        });

        // Roles
        modelBuilder.Entity<Role>(entity =>
        {
            entity.ToTable("roles");

            entity.HasKey(r => r.Id);

            entity.Property(r => r.Id)
                .HasColumnName("id");

            entity.Property(r => r.Name)
                .HasColumnName("name")
                .HasMaxLength(50)
                .IsRequired();

            entity.HasIndex(r => r.Name)
                .IsUnique();
        });

        // UserRoles
        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.ToTable("user_roles");

            entity.HasKey(ur => new { ur.UserId, ur.RoleId });

            entity.Property(ur => ur.UserId)
                .HasColumnName("user_id");

            entity.Property(ur => ur.RoleId)
                .HasColumnName("role_id");

            entity.HasOne(ur => ur.User)
                .WithMany(u => u.UserRoles)
                .HasForeignKey(ur => ur.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ur => ur.Role)
                .WithMany(r => r.UserRoles)
                .HasForeignKey(ur => ur.RoleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Permissions
        modelBuilder.Entity<Permission>(entity =>
        {
            entity.ToTable("permissions");

            entity.HasKey(p => p.Id);

            entity.HasData(
                PermissionCatalog.All.Select((permission, index) => new Permission
                {
                    Id = index + 1,
                    Name = permission.Name,
                    Description = permission.Description,
                    Module = permission.Module
                })
            );

            entity.Property(p => p.Name)
                .HasMaxLength(100)
                .IsRequired();

            entity.HasIndex(p => p.Name)
                .IsUnique();

            entity.Property(p => p.Description)
                .HasMaxLength(250)
                .IsRequired();

            entity.Property(p => p.Module)
                .HasMaxLength(100)
                .IsRequired();
        });

        // RolePermissions
        modelBuilder.Entity<RolePermission>(entity =>
        {
            entity.ToTable("role_permissions");

            entity.HasKey(rp => new
            {
                rp.RoleId,
                rp.PermissionId
            });

            entity.HasOne(rp => rp.Role)
                .WithMany(r => r.RolePermissions)
                .HasForeignKey(rp => rp.RoleId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(rp => rp.Permission)
                .WithMany(p => p.RolePermissions)
                .HasForeignKey(rp => rp.PermissionId)
                .OnDelete(DeleteBehavior.Cascade);
        });


        // Başlangıç rol-yetki eşleştirmeleri
        var permissionEntries = PermissionCatalog.All
            .Select((permission, index) => new
            {
                permission.Name,
                Id = index + 1
            })
            .ToList();

        var developerPermissions = new HashSet<string>
        {
            PermissionCatalog.AssetsView,
            PermissionCatalog.AssetsCreate,
            PermissionCatalog.AssetsEdit,
            PermissionCatalog.ScansView,
            PermissionCatalog.ScansStart,
            PermissionCatalog.FindingsView,
            PermissionCatalog.SbomsView,
            PermissionCatalog.UsersView
        };

        var userPermissions = new HashSet<string>
        {
            PermissionCatalog.AssetsView,
            PermissionCatalog.ScansView,
            PermissionCatalog.FindingsView,
            PermissionCatalog.SbomsView
        };

        var rolePermissions = new List<RolePermission>();

        foreach (var permission in permissionEntries)
        {
            // SuperAdmin: bütün yetkiler
            rolePermissions.Add(new RolePermission
            {
                RoleId = 1,
                PermissionId = permission.Id
            });

            // Admin: bütün yetkiler
            rolePermissions.Add(new RolePermission
            {
                RoleId = 2,
                PermissionId = permission.Id
            });

            // Developer
            if (developerPermissions.Contains(permission.Name))
            {
                rolePermissions.Add(new RolePermission
                {
                    RoleId = 3,
                    PermissionId = permission.Id
                });
            }

            // User
            if (userPermissions.Contains(permission.Name))
            {
                rolePermissions.Add(new RolePermission
                {
                    RoleId = 4,
                    PermissionId = permission.Id
                });
            }
        }

        modelBuilder.Entity<RolePermission>().HasData(rolePermissions);


        // Assets
        modelBuilder.Entity<Asset>(entity =>
        {
            entity.ToTable("assets");

            entity.HasKey(a => a.Id);

            entity.Property(a => a.Id)
                .HasColumnName("id");

            entity.Property(a => a.Name)
                .HasColumnName("name")
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(a => a.Type)
                .HasColumnName("type")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(a => a.Url)
                .HasColumnName("url")
                .HasMaxLength(500);

            entity.Property(a => a.Description)
                .HasColumnName("description")
                .HasMaxLength(1000);


            entity.Property(a => a.IsActive)
                .HasColumnName("is_active")
                .HasDefaultValue(true);

            entity.Property(a => a.CreatedAt)
                .HasColumnName("created_at");

            entity.Property(a => a.UpdatedAt)
                .HasColumnName("updated_at");

            entity.Property(a => a.CreatedByUserId)
                .HasColumnName("created_by_user_id");

            entity.Property(a => a.AssignedToUserId)
                .HasColumnName("assigned_to_user_id");

            entity.Property(a => a.OrganizationId)
                .HasColumnName("organization_id")
                .IsRequired();

            entity.HasOne(a => a.Organization)
                .WithMany(o => o.Assets)
                .HasForeignKey(a => a.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(a => a.OrganizationId);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.CreatedByUserId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.AssignedToUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });


        // ScanRuns
        modelBuilder.Entity<ScanRun>(entity =>
        {
            entity.ToTable("scan_runs");

            entity.HasKey(s => s.Id);

            entity.Property(s => s.Id)
                .HasColumnName("id");

            entity.Property(s => s.AssetId)
                .HasColumnName("asset_id")
                .IsRequired();

            entity.Property(s => s.StartedByUserId)
                .HasColumnName("started_by_user_id");

            entity.Property(s => s.Scanner)
                .HasColumnName("scanner")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(s => s.Source)
                .HasColumnName("source")
                .HasMaxLength(1000)
                .IsRequired();

            entity.Property(s => s.Status)
                .HasColumnName("status")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(s => s.StartedAt)
                .HasColumnName("started_at");

            entity.Property(s => s.CompletedAt)
                .HasColumnName("completed_at");

            entity.Property(s => s.Error)
                .HasColumnName("error")
                .HasMaxLength(5000);

            entity.HasOne(s => s.Asset)
                .WithMany()
                .HasForeignKey(s => s.AssetId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(s => s.StartedByUser)
                .WithMany()
                .HasForeignKey(s => s.StartedByUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });


        // ScheduledScans
        modelBuilder.Entity<ScheduledScan>(entity =>
        {
            entity.ToTable("scheduled_scans");

            entity.HasKey(s => s.Id);

            entity.Property(s => s.Id)
                .HasColumnName("id");

            entity.Property(s => s.AssetId)
                .HasColumnName("asset_id")
                .IsRequired();

            entity.Property(s => s.ScheduledByUserId)
                .HasColumnName("scheduled_by_user_id");

            entity.Property(s => s.Scanner)
                .HasColumnName("scanner")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(s => s.Status)
                .HasColumnName("status")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(s => s.ScheduledAt)
                .HasColumnName("scheduled_at");

            entity.Property(s => s.CreatedAt)
                .HasColumnName("created_at");

            entity.Property(s => s.StartedAt)
                .HasColumnName("started_at");

            entity.Property(s => s.CompletedAt)
                .HasColumnName("completed_at");

            entity.Property(s => s.ScanRunId)
                .HasColumnName("scan_run_id");

            entity.Property(s => s.Error)
                .HasColumnName("error")
                .HasMaxLength(5000);

            entity.HasOne(s => s.Asset)
                .WithMany()
                .HasForeignKey(s => s.AssetId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(s => s.ScheduledByUser)
                .WithMany()
                .HasForeignKey(s => s.ScheduledByUserId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(s => s.ScanRun)
                .WithMany()
                .HasForeignKey(s => s.ScanRunId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // Sboms
        modelBuilder.Entity<Sbom>(entity =>
        {
            entity.ToTable("sboms");

            entity.HasKey(s => s.Id);

            entity.Property(s => s.Id)
                .HasColumnName("id");

            entity.Property(s => s.AssetId)
                .HasColumnName("asset_id")
                .IsRequired();

            entity.Property(s => s.ScanRunId)
                .HasColumnName("scan_run_id");

            entity.HasIndex(s => s.ScanRunId)
                .IsUnique()
                .HasFilter("scan_run_id IS NOT NULL");

            entity.Property(s => s.Format)
                .HasColumnName("format")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(s => s.FilePath)
                .HasColumnName("file_path")
                .HasMaxLength(2000)
                .IsRequired();

            entity.Property(s => s.FileName)
                .HasColumnName("file_name")
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(s => s.CreatedAt)
                .HasColumnName("created_at");

            entity.HasOne(s => s.Asset)
                .WithMany()
                .HasForeignKey(s => s.AssetId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(s => s.ScanRun)
                .WithMany()
                .HasForeignKey(s => s.ScanRunId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasIndex(s => s.AssetId);

        });


        // FindingTrackings
        modelBuilder.Entity<FindingTracking>(entity =>
        {
            entity.ToTable("finding_trackings");

            entity.HasKey(ft => ft.Id);

            entity.Property(ft => ft.AssetId)
                .HasColumnName("asset_id")
                .IsRequired();

            entity.Property(ft => ft.Fingerprint)
                .HasColumnName("fingerprint")
                .HasMaxLength(1000)
                .IsRequired();

            entity.Property(ft => ft.FirstSeenAt)
                .HasColumnName("first_seen_at")
                .IsRequired();

            entity.Property(ft => ft.LastSeenAt)
                .HasColumnName("last_seen_at")
                .IsRequired();

            // Aynı asset içerisinde aynı bulgu için tek takip kaydı.
            entity.HasIndex(ft => new
            {
                ft.AssetId,
                ft.Fingerprint
            }).IsUnique();

            entity.HasOne(ft => ft.Asset)
                .WithMany()
                .HasForeignKey(ft => ft.AssetId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Findings
        modelBuilder.Entity<Finding>(entity =>
        {
            entity.ToTable("findings");

            entity.HasKey(f => f.Id);

            entity.Property(f => f.Id)
                .HasColumnName("id");

            entity.Property(f => f.AssetId)
                .HasColumnName("asset_id")
                .IsRequired();

            entity.Property(f => f.ScanRunId)
                .HasColumnName("scan_run_id")
                .IsRequired();

            entity.Property(f => f.FindingTrackingId)
                .HasColumnName("finding_tracking_id")
                .IsRequired();

            entity.Property(f => f.CheckId)
                .HasColumnName("check_id")
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(f => f.Identifier)
                .HasColumnName("identifier")
                .HasMaxLength(500)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.IdentifierType)
                .HasColumnName("identifier_type")
                .HasMaxLength(100)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.Title)
                .HasColumnName("title")
                .HasMaxLength(1000)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.Path)
                .HasColumnName("path")
                .HasMaxLength(1000)
                .IsRequired();

            entity.Property(f => f.StartLine)
                .HasColumnName("start_line");

            entity.Property(f => f.StartColumn)
                .HasColumnName("start_column");

            entity.Property(f => f.EndLine)
                .HasColumnName("end_line");

            entity.Property(f => f.EndColumn)
                .HasColumnName("end_column");

            entity.Property(f => f.Message)
                .HasColumnName("message")
                .HasMaxLength(5000)
                .IsRequired();

            entity.Property(f => f.Category)
                .HasColumnName("category")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(f => f.Severity)
                .HasColumnName("severity")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(f => f.PackageName)
                .HasColumnName("package_name")
                .HasMaxLength(500)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.InstalledVersion)
                .HasColumnName("installed_version")
                .HasMaxLength(100)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.FixedVersion)
                .HasColumnName("fixed_version")
                .HasMaxLength(100)
                .HasDefaultValue("")
                .IsRequired();

            entity.Property(f => f.Status)
                .HasColumnName("status")
                .HasMaxLength(50)
                .HasDefaultValue("Open")
                .IsRequired();

            entity.Property(f => f.Confidence)
                .HasColumnName("confidence")
                .HasMaxLength(50);

            entity.Property(f => f.Impact)
                .HasColumnName("impact")
                .HasMaxLength(50);

            entity.Property(f => f.Cwe)
                .HasColumnName("cwe")
                .HasMaxLength(500);

            entity.Property(f => f.Owasp)
                .HasColumnName("owasp")
                .HasMaxLength(500);

            entity.Property(f => f.VulnerabilityClass)
                .HasColumnName("vulnerability_class")
                .HasMaxLength(500);

            entity.Property(f => f.Reference)
                .HasColumnName("reference")
                .HasMaxLength(1000);

            entity.Property(f => f.CreatedAt)
                .HasColumnName("created_at");

            entity.Property(f => f.OccurrenceType)
                .HasColumnName("occurrence_type")
                .HasMaxLength(50)
                .HasDefaultValue("New")
                .IsRequired();

            entity.HasOne(f => f.Asset)
                .WithMany()
                .HasForeignKey(f => f.AssetId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(f => f.ScanRun)
                .WithMany(s => s.Findings)
                .HasForeignKey(f => f.ScanRunId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(f => f.FindingTracking)
                .WithMany(ft => ft.Findings)
                .HasForeignKey(f => f.FindingTrackingId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Finding Status Change Requests
        modelBuilder.Entity<FindingStatusChangeRequest>(entity =>
        {
            entity.ToTable("finding_status_change_requests");

            entity.HasKey(r => r.Id);

            entity.Property(r => r.Id)
                .HasColumnName("id");

            entity.Property(r => r.FindingId)
                .HasColumnName("finding_id")
                .IsRequired();

            entity.Property(r => r.CurrentStatus)
                .HasColumnName("current_status")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(r => r.RequestedStatus)
                .HasColumnName("requested_status")
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(r => r.RequestReason)
                .HasColumnName("request_reason")
                .HasMaxLength(2000)
                .IsRequired();

            entity.Property(r => r.RequestedByUserId)
                .HasColumnName("requested_by_user_id")
                .IsRequired();

            entity.Property(r => r.RequestedAt)
                .HasColumnName("requested_at")
                .IsRequired();

            entity.Property(r => r.ApprovalStatus)
                .HasColumnName("approval_status")
                .HasMaxLength(50)
                .HasDefaultValue("Pending")
                .IsRequired();

            entity.Property(r => r.ReviewedByUserId)
                .HasColumnName("reviewed_by_user_id");

            entity.Property(r => r.ReviewedAt)
                .HasColumnName("reviewed_at");

            entity.Property(r => r.DecisionReason)
                .HasColumnName("decision_reason")
                .HasMaxLength(2000);

            entity.HasOne(r => r.Finding)
                .WithMany()
                .HasForeignKey(r => r.FindingId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.RequestedByUser)
                .WithMany()
                .HasForeignKey(r => r.RequestedByUserId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.ReviewedByUser)
                .WithMany()
                .HasForeignKey(r => r.ReviewedByUserId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasIndex(r => r.FindingId);

            entity.HasIndex(r => r.ApprovalStatus);

            // Bir Finding için aynı anda yalnızca bir Pending talep olabilir.
            entity.HasIndex(r => r.FindingId)
                .IsUnique()
                .HasFilter("\"approval_status\" = 'Pending'");
        });

        // AuditLogs
        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.ToTable("audit_logs");

            entity.HasKey(a => a.Id);

            entity.Property(a => a.Id)
                .HasColumnName("id");

            entity.Property(a => a.UserId)
                .HasColumnName("user_id");

            entity.Property(a => a.OrganizationId)
                .HasColumnName("organization_id");

            entity.Property(a => a.UserName)
                .HasColumnName("user_name")
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(a => a.Action)
                .HasColumnName("action")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(a => a.EntityType)
                .HasColumnName("entity_type")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(a => a.EntityId)
                .HasColumnName("entity_id");

            entity.Property(a => a.EntityName)
                .HasColumnName("entity_name")
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(a => a.Description)
                .HasColumnName("description")
                .HasMaxLength(2000)
                .IsRequired();

            entity.Property(a => a.CreatedAt)
                .HasColumnName("created_at")
                .IsRequired();

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(a => a.UserId)
                .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne<Organization>()
                .WithMany()
                .HasForeignKey(a => a.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(a => a.CreatedAt);
            entity.HasIndex(a => a.UserId);
            entity.HasIndex(a => a.OrganizationId);
        });

        // Integrations
        modelBuilder.Entity<Integration>(entity =>
        {
            entity.ToTable("integrations");

            entity.HasKey(i => i.Id);

            entity.Property(i => i.Id)
                .HasColumnName("id");

            entity.Property(i => i.Name)
                .HasColumnName("name")
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(i => i.Description)
                .HasColumnName("description")
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(i => i.Logo)
                .HasColumnName("logo")
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(i => i.IsActive)
                .HasColumnName("is_active")
                .HasDefaultValue(true);

            entity.HasData(
                new Integration
                {
                    Id = 1,
                    Name = "Semgrep",
                    Description = "Static Application Security Testing (SAST)",
                    Logo = "/integrations/semgrep.png",
                    IsActive = true
                },
                new Integration
                {
                    Id = 2,
                    Name = "Trivy",
                    Description = "Vulnerability and SBOM scanning",
                    Logo = "/integrations/trivy.png",
                    IsActive = true
                },
                new Integration
                {
                    Id = 3,
                    Name = "Gitleaks",
                    Description = "Secret detection and credential scanning",
                    Logo = "/integrations/gitleaks.png",
                    IsActive = true
                },
                new Integration
                {
                    Id = 4,
                    Name = "SonarQube",
                    Description = "Code quality and security analysis",
                    Logo = "/integrations/sonarqube.png",
                    IsActive = true
                }
            );
        });

        // IntegrationInstances
        modelBuilder.Entity<IntegrationInstance>(entity =>
        {
            entity.ToTable("integration_instances");

            entity.HasKey(i => i.Id);

            entity.Property(i => i.Id)
                .HasColumnName("id");

            entity.Property(i => i.IntegrationId)
                .HasColumnName("integration_id")
                .IsRequired();

            entity.Property(i => i.Name)
                .HasColumnName("name")
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(i => i.Endpoint)
                .HasColumnName("endpoint")
                .HasMaxLength(500)
                .IsRequired();

            entity.HasOne(i => i.Integration)
                .WithMany(i => i.Instances)
                .HasForeignKey(i => i.IntegrationId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasAlternateKey(i => new
            {
                i.IntegrationId,
                i.Id
            });

            entity.HasData(
                new IntegrationInstance
                {
                    Id = 1,
                    IntegrationId = 1,
                    Name = "Semgrep Instance 1",
                    Endpoint = "localhost:5278"
                },
                new IntegrationInstance
                {
                    Id = 2,
                    IntegrationId = 2,
                    Name = "Trivy Instance 1",
                    Endpoint = "localhost:5279"
                },
                new IntegrationInstance
                {
                    Id = 3,
                    IntegrationId = 3,
                    Name = "Gitleaks Instance 1",
                    Endpoint = "localhost:5280"
                },
                new IntegrationInstance
                {
                    Id = 4,
                    IntegrationId = 4,
                    Name = "SonarQube Instance 1",
                    Endpoint = "localhost:5264"
                }
            );
        });


        // OrganizationIntegrationInstances
        modelBuilder.Entity<OrganizationIntegrationInstance>(entity =>
        {
            entity.ToTable("organization_integration_instances");

            entity.HasKey(a => a.Id);

            entity.Property(a => a.Id)
                .HasColumnName("id");

            entity.Property(a => a.OrganizationId)
                .HasColumnName("organization_id")
                .IsRequired();

            entity.Property(a => a.IntegrationId)
                .HasColumnName("integration_id")
                .IsRequired();

            entity.Property(a => a.IntegrationInstanceId)
                .HasColumnName("integration_instance_id")
                .IsRequired();

            // Bir organizasyonda aynı entegrasyon için tek atama.
            entity.HasIndex(a => new
            {
                a.OrganizationId,
                a.IntegrationId
            }).IsUnique();

            entity.HasOne(a => a.Organization)
                .WithMany(o => o.IntegrationInstances)
                .HasForeignKey(a => a.OrganizationId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(a => a.Integration)
                .WithMany(i => i.OrganizationAssignments)
                .HasForeignKey(a => a.IntegrationId)
                .OnDelete(DeleteBehavior.Restrict);

            // Instance'ın ilgili Integration'a ait olmasını garanti eder.
            entity.HasOne(a => a.IntegrationInstance)
                .WithMany(i => i.OrganizationAssignments)
                .HasForeignKey(a => new
                {
                    a.IntegrationId,
                    a.IntegrationInstanceId
                })
                .HasPrincipalKey(i => new
                {
                    i.IntegrationId,
                    i.Id
                })
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}