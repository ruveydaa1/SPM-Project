namespace Application.Interfaces;

public interface ISbomGenerationMessageProducer
{
    Task SendAsync(int assetId, string source);
}