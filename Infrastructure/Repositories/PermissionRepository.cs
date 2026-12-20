using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class PermissionRepository : IPermissionRepository
{
    private readonly AppDbContext _context;

    public PermissionRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<bool> HasPermissionAsync(
        int userId,
        string permissionName)
    {
        return await _context.UserRoles
            .AnyAsync(ur =>
                ur.UserId == userId &&
                ur.Role.RolePermissions.Any(rp =>
                    rp.Permission.Name == permissionName
                )
            );
    }

    public async Task<List<string>> GetUserPermissionsAsync(int userId)
    {
        return await _context.UserRoles
            .Where(ur => ur.UserId == userId)
            .SelectMany(ur => ur.Role.RolePermissions)
            .Select(rp => rp.Permission.Name)
            .Distinct()
            .OrderBy(name => name)
            .ToListAsync();
    }

    public async Task<List<Permission>> GetAllAsync()
    {
        return await _context.Permissions
            .OrderBy(p => p.Module)
            .ThenBy(p => p.Id)
            .ToListAsync();
    }

    public async Task<List<Permission>> GetByIdsAsync(
        IEnumerable<int> permissionIds)
    {
        var ids = permissionIds.Distinct().ToList();

        return await _context.Permissions
            .Where(p => ids.Contains(p.Id))
            .ToListAsync();
    }
}
