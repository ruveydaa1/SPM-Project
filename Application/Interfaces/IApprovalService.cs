using Application.DTOs.Approval;

namespace Application.Interfaces;

public interface IApprovalService
{
    Task<IReadOnlyList<ApprovalResponseDto>> GetAllAsync();

    Task<bool> ApproveAsync(int trackingId, int reviewerUserId);

    Task<bool> RejectAsync(
        int trackingId,
        int reviewerUserId,
        string rejectionReason);
}
