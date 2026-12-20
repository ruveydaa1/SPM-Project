using Application.DTOs;

namespace Application.Interfaces;

public interface IAuditLogService
{
    Task LogAsync(
        int? userId,
        string userName,
        string action,
        string entityType,
        int? entityId,
        string entityName,
        string description,
        int? organizationId);

    Task<List<AuditLogResponse>> GetAllAsync(
        int? organizationId,
        bool isSuperAdmin);
}
