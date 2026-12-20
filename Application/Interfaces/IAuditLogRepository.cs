using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces;

public interface IAuditLogRepository
{
    Task AddAsync(AuditLog auditLog);
    Task SaveChangesAsync();

    Task<List<AuditLogResponse>> GetAllAsync(
        int? organizationId,
        bool includeAll);
}
