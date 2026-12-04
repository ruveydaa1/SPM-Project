using Application.Interfaces;

namespace Infrastructure.Services;

public class SbomGenerationMessageProducer : ISbomGenerationMessageProducer
{
    private readonly KafkaScanProducer _kafkaScanProducer;

    public SbomGenerationMessageProducer(
        KafkaScanProducer kafkaScanProducer)
    {
        _kafkaScanProducer = kafkaScanProducer;
    }

    public async Task SendAsync(int assetId, string source)
    {
        await _kafkaScanProducer.SendSbomGenerationRequestAsync(
            assetId,
            source);
    }
}