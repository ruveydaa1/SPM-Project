using Domain.Entities;

namespace Application.Interfaces;

public interface IPermissionRepository
{
    Task<bool> HasPermissionAsync(
        int userId,
        string permissionName);
    
    Task<List<string>> GetUserPermissionsAsync(int userId);
    
    Task<List<Permission>> GetAllAsync();

    Task<List<Permission>> GetByIdsAsync(
        IEnumerable<int> permissionIds);
}
