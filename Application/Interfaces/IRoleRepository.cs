using Domain.Entities;

namespace Application.Interfaces;

public interface IRoleRepository
{
    Task<List<Role>> GetAllAsync();

    Task<Role?> GetByIdAsync(int id);

    Task<Role?> GetByNameAsync(string name);

    Task AddAsync(Role role);

    Task UpdateAsync(Role role);
    Task<bool> HasUsersAsync(int roleId);
    Task DeleteAsync(Role role);

    Task UpdateRolePermissionsAsync(
        Role role,
        IEnumerable<int> permissionIds);

    Task SaveChangesAsync();
}
