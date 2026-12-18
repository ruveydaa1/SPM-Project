using Domain.Entities;

namespace Application.Interfaces;

public interface IApprovalRepository
{
    Task<IReadOnlyList<FindingTracking>> GetAllWithDetailsAsync();

    Task<FindingTracking?> GetByIdAsync(int trackingId);

    Task SaveChangesAsync();
}
