using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class FindingStatusChangeRequestRepository
    : IFindingStatusChangeRequestRepository
{
    private readonly AppDbContext _context;

    public FindingStatusChangeRequestRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<FindingStatusChangeRequest>> GetAllAsync()
    {
        return await _context.FindingStatusChangeRequests
            .Include(r => r.Finding)
                .ThenInclude(f => f!.Asset)
            .Include(r => r.Finding)
                .ThenInclude(f => f!.ScanRun)
            .Include(r => r.RequestedByUser)
            .Include(r => r.ReviewedByUser)
            .OrderByDescending(r => r.RequestedAt)
            .ToListAsync();
    }

    public async Task<FindingStatusChangeRequest?> GetByIdAsync(int id)
    {
        return await _context.FindingStatusChangeRequests
            .Include(r => r.Finding)
                .ThenInclude(f => f!.Asset)
            .Include(r => r.Finding)
                .ThenInclude(f => f!.ScanRun)
            .Include(r => r.RequestedByUser)
            .Include(r => r.ReviewedByUser)
            .FirstOrDefaultAsync(r => r.Id == id);
    }

    public async Task<bool> HasPendingRequestAsync(int findingId)
    {
        return await _context.FindingStatusChangeRequests
            .AnyAsync(r =>
                r.FindingId == findingId &&
                r.ApprovalStatus == "Pending");
    }

    public async Task AddAsync(FindingStatusChangeRequest request)
    {
        await _context.FindingStatusChangeRequests.AddAsync(request);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
