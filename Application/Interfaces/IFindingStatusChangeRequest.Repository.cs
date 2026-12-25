using Domain.Entities;

namespace Application.Interfaces;

public interface IFindingStatusChangeRequestRepository
{
    Task<List<FindingStatusChangeRequest>> GetAllAsync();

    Task<FindingStatusChangeRequest?> GetByIdAsync(int id);

    Task<bool> HasPendingRequestAsync(int findingId);

    Task AddAsync(FindingStatusChangeRequest request);

    Task SaveChangesAsync();
}
