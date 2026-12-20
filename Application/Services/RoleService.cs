using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class RoleService : IRoleService
{
    private readonly IRoleRepository _roleRepository;
    private readonly IPermissionRepository _permissionRepository;

    private static readonly string[] SystemRoles =
    {
        "SuperAdmin",
        "Admin"
    };

    public RoleService(
        IRoleRepository roleRepository,
        IPermissionRepository permissionRepository)
    {
        _roleRepository = roleRepository;
        _permissionRepository = permissionRepository;
    }

    public async Task<List<RoleResponseDto>> GetAllAsync()
    {
        var roles = await _roleRepository.GetAllAsync();

        return roles.Select(MapToDto).ToList();
    }

    public async Task<RoleResponseDto?> GetByIdAsync(int id)
    {
        var role = await _roleRepository.GetByIdAsync(id);

        return role == null ? null : MapToDto(role);
    }

    public async Task<List<PermissionResponseDto>> GetAllPermissionsAsync()
    {
        var permissions = await _permissionRepository.GetAllAsync();

        return permissions.Select(MapPermissionToDto).ToList();
    }

    public async Task<RoleResponseDto> CreateAsync(
        CreateRoleRequest request)
    {
        var roleName = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(roleName))
        {
            throw new InvalidOperationException(
                "Role name cannot be empty.");
        }

        if (IsSystemRole(roleName))
        {
            throw new InvalidOperationException(
                "System role names cannot be used.");
        }

        var existingRoles = await _roleRepository.GetAllAsync();

        if (existingRoles.Any(r =>
            string.Equals(
                r.Name,
                roleName,
                StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                "A role with this name already exists.");
        }

        var permissions = await ValidatePermissionsAsync(
            request.PermissionIds);

        var role = new Role
        {
            Name = roleName
        };

        await _roleRepository.AddAsync(role);
        await _roleRepository.SaveChangesAsync();

        await _roleRepository.UpdateRolePermissionsAsync(
            role,
            permissions.Select(p => p.Id));

        await _roleRepository.SaveChangesAsync();

        role = await _roleRepository.GetByIdAsync(role.Id)
            ?? throw new InvalidOperationException(
                "The created role could not be retrieved.");

        return MapToDto(role);
    }

    public async Task<RoleResponseDto> UpdateAsync(
        int id,
        UpdateRoleRequest request)
    {
        var role = await GetRoleOrThrowAsync(id);

        if (IsSystemRole(role.Name))
        {
            throw new InvalidOperationException(
                "System roles cannot be modified.");
        }

        var roleName = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(roleName))
        {
            throw new InvalidOperationException(
                "Role name cannot be empty.");
        }

        if (IsSystemRole(roleName))
        {
            throw new InvalidOperationException(
                "System role names cannot be used.");
        }

        var existingRoles = await _roleRepository.GetAllAsync();

        if (existingRoles.Any(r =>
            r.Id != id &&
            string.Equals(
                r.Name,
                roleName,
                StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                "A role with this name already exists.");
        }

        role.Name = roleName;

        await _roleRepository.UpdateAsync(role);
        await _roleRepository.SaveChangesAsync();

        return MapToDto(role);
    }

    public async Task UpdatePermissionsAsync(
        int id,
        UpdateRolePermissionsRequest request)
    {
        var role = await GetRoleOrThrowAsync(id);

        if (IsSystemRole(role.Name))
        {
            throw new InvalidOperationException(
                "Permissions of system roles cannot be modified.");
        }

        var permissions = await ValidatePermissionsAsync(
            request.PermissionIds);

        await _roleRepository.UpdateRolePermissionsAsync(
            role,
            permissions.Select(p => p.Id));

        await _roleRepository.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        var role = await GetRoleOrThrowAsync(id);

        if (IsSystemRole(role.Name))
        {
            throw new InvalidOperationException(
                "System roles cannot be deleted.");
        }

        if (await _roleRepository.HasUsersAsync(id))
        {
            throw new InvalidOperationException(
                "This role is assigned to users and cannot be deleted.");
        }

        await _roleRepository.DeleteAsync(role);
        await _roleRepository.SaveChangesAsync();
    }

    private async Task<Role> GetRoleOrThrowAsync(int id)
    {
        return await _roleRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException(
                $"Role with ID {id} was not found.");
    }

    private async Task<List<Permission>> ValidatePermissionsAsync(
        IEnumerable<int>? permissionIds)
    {
        var ids = permissionIds?.Distinct().ToList() ?? new List<int>();

        var permissions = await _permissionRepository.GetByIdsAsync(ids);

        if (permissions.Count != ids.Count)
        {
            throw new InvalidOperationException(
                "One or more permission IDs are invalid.");
        }

        return permissions;
    }

    private static bool IsSystemRole(string roleName)
    {
        return SystemRoles.Contains(
            roleName,
            StringComparer.OrdinalIgnoreCase);
    }

    private static RoleResponseDto MapToDto(Role role)
    {
        return new RoleResponseDto
        {
            Id = role.Id,
            Name = role.Name,
            IsSystemRole = IsSystemRole(role.Name),
            Permissions = role.RolePermissions
                .Select(rp => MapPermissionToDto(rp.Permission))
                .ToList()
        };
    }

    private static PermissionResponseDto MapPermissionToDto(
        Permission permission)
    {
        return new PermissionResponseDto
        {
            Id = permission.Id,
            Name = permission.Name,
            Description = permission.Description,
            Module = permission.Module
        };
    }
}
