using System.Security.Cryptography;
using System.Text;
using Application.DTOs.Scan;
using Application.Interfaces;

namespace Application.Services;

public class FindingFingerprintService : IFindingFingerprintService
{
    public string Generate(string scanner, ScanFindingDto finding)
    {
        var values = new[]
        {
            scanner,
            finding.Category,
            finding.CheckId,
            finding.IdentifierType,
            finding.Identifier,
            finding.Path,
            finding.PackageName
        };

        var normalizedValues = values.Select(value =>
            (value ?? string.Empty)
                .Trim(' ')
                .Replace("|", "||"));

        var fingerprintContent = string.Join("|", normalizedValues);

        var hash = MD5.HashData(
            Encoding.UTF8.GetBytes(fingerprintContent));

        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}