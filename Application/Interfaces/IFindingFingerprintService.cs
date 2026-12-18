using Application.DTOs.Scan;

namespace Application.Interfaces;

public interface IFindingFingerprintService
{
    string Generate(string scanner, ScanFindingDto finding);
}