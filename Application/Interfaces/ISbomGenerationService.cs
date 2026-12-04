using Application.DTOs.Sboms;

namespace Application.Interfaces;

public interface ISbomGenerationService
{
    Task GenerateSbomAsync(GenerateSbomRequest request);
}
