using Application.DTOs.Approval;
using Domain.Entities;

namespace Application.Interfaces;

public interface IFindingStatusChangeRequestService
{
    Task<FindingStatusChangeRequest> CreateRequestAsync(
        int findingId,
        string requestedStatus,
        string requestReason,
        int requestedByUserId);

    Task<List<FindingStatusChangeRequestResponseDto>> GetAllAsync(
        int currentUserId,
        bool isSuperAdmin);

    Task ApproveAsync(
        int requestId,
        int reviewerUserId,
        string decisionReason,
        bool isSuperAdmin);

    Task RejectAsync(
        int requestId,
        int reviewerUserId,
        string decisionReason,
        bool isSuperAdmin);
}