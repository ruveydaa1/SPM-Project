using Application.DTOs.Approval;

namespace Application.Interfaces;

public interface IApprovalService
{
    Task<IReadOnlyList<ApprovalResponseDto>> GetAllAsync(
        int currentUserId,
        bool isSuperAdmin);

    Task<bool> ApproveAsync(
        int trackingId,
        int reviewerUserId,
        bool isSuperAdmin);

    Task<bool> RejectAsync(
        int trackingId,
        int reviewerUserId,
        string rejectionReason,
        bool isSuperAdmin);
}
