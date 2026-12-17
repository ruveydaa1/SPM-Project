using Application.DTOs;

namespace Application.Interfaces;

public interface IRoleService
{
    Task<List<RoleResponseDto>> GetAllAsync();

    Task<RoleResponseDto?> GetByIdAsync(int id);

    Task<List<PermissionResponseDto>> GetAllPermissionsAsync();

    Task<RoleResponseDto> CreateAsync(CreateRoleRequest request);

    Task<RoleResponseDto> UpdateAsync(
        int id,
        UpdateRoleRequest request);

    Task UpdatePermissionsAsync(
        int id,
        UpdateRolePermissionsRequest request);

    Task DeleteAsync(int id);
}
