
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class AuditLogService : IAuditLogService
{
    private readonly IAuditLogRepository _auditLogRepository;

    public AuditLogService(IAuditLogRepository auditLogRepository)
    {
        _auditLogRepository = auditLogRepository;
    }

    public async Task LogAsync(
        int? userId,
        string userName,
        string action,
        string entityType,
        int? entityId,
        string entityName,
        string description,
        int? organizationId)
    {
        var auditLog = new AuditLog
        {
            UserId = userId,
            OrganizationId = organizationId,
            UserName = string.IsNullOrWhiteSpace(userName)
                ? "System"
                : userName,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            EntityName = string.IsNullOrWhiteSpace(entityName)
                ? entityType
                : entityName,
            Description = description,
            CreatedAt = DateTime.UtcNow
        };

        await _auditLogRepository.AddAsync(auditLog);
        await _auditLogRepository.SaveChangesAsync();
    }

    public async Task<List<AuditLogResponse>> GetAllAsync(
        int? organizationId,
        bool isSuperAdmin)
    {
        return await _auditLogRepository.GetAllAsync(
            organizationId,
            isSuperAdmin);
    }
}
