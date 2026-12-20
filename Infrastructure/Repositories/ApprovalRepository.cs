using Microsoft.EntityFrameworkCore;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;

namespace Infrastructure.Repositories;

public class ApprovalRepository : IApprovalRepository
{
    private readonly AppDbContext _context;

    public ApprovalRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<FindingTracking>> GetAllWithDetailsAsync()
    {
        return await _context.FindingTrackings
            .AsNoTracking()
            .Include(ft => ft.ReviewedByUser)
            .Include(ft => ft.Asset)
            .Include(ft => ft.Findings)
                .ThenInclude(f => f.ScanRun)
            .OrderByDescending(ft => ft.LastSeenAt)
            .ToListAsync();
    }

    public async Task<FindingTracking?> GetByIdAsync(int trackingId)
    {
        return await _context.FindingTrackings
            .Include(ft => ft.Asset)
            .FirstOrDefaultAsync(ft => ft.Id == trackingId);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
