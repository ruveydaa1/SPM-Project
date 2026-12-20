
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class AuditLogRepository : IAuditLogRepository
{
    private readonly AppDbContext _context;

    public AuditLogRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(AuditLog auditLog)
    {
        await _context.AuditLogs.AddAsync(auditLog);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }

    public async Task<List<AuditLogResponse>> GetAllAsync(
        int? organizationId,
        bool includeAll)
    {
        var query = _context.AuditLogs
            .AsNoTracking()
            .AsQueryable();

        if (!includeAll)
        {
            query = query.Where(a => a.OrganizationId == organizationId);
        }

        return await query
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => new AuditLogResponse
            {
                Id = a.Id,
                UserId = a.UserId,
                UserName = a.UserName,
                Action = a.Action,
                EntityType = a.EntityType,
                EntityId = a.EntityId,
                EntityName = a.EntityName,
                Description = a.Description,
                CreatedAt = a.CreatedAt
            })
            .ToListAsync();
    }
}
