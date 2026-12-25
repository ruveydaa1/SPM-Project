using Domain.Entities;

namespace Application.Interfaces;

public interface IIntegrationRepository
{
    Task<List<Integration>> GetAllAsync();

    Task<Integration?> GetByIdAsync(int id);

    Task<IntegrationInstance?> GetInstanceByIdAsync(int id);
    Task<List<IntegrationInstance>> GetInstancesByIdsAsync(List<int> ids);
    
    Task<bool> IsInstanceAssignedAsync(int instanceId);
    
    Task AddInstanceAsync(IntegrationInstance instance);

    Task DeleteInstanceAsync(IntegrationInstance instance);

    Task SaveChangesAsync();
}
