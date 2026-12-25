namespace Application.DTOs.Approval;

public class CreateFindingStatusChangeRequestDto
{
    public string RequestedStatus { get; set; } = string.Empty;
    public string RequestReason { get; set; } = string.Empty;
}
