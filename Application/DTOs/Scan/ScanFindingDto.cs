
namespace Application.DTOs.Scan;

public class ScanFindingDto
{
    // TarayÄ±cÄ±nÄ±n kendi kural veya kontrol kimliÄŸi
    public string CheckId { get; set; } = string.Empty;

    // CVE, GHSA veya baÅŸka bir zafiyet kimliÄŸi
    public string Identifier { get; set; } = string.Empty;

    // CVE, GHSA, SemgrepRule vb.
    public string IdentifierType { get; set; } = string.Empty;

    // Bulgunun kÄ±sa adÄ±
    public string Title { get; set; } = string.Empty;

    // Etkilenen dosya veya hedef
    public string Path { get; set; } = string.Empty;

    // Kaynak kodu konum bilgileri
    public int? StartLine { get; set; }

    public int? StartColumn { get; set; }

    public int? EndLine { get; set; }

    public int? EndColumn { get; set; }

    // Bulgunun aÃ§Ä±klamasÄ±
    public string Message { get; set; } = string.Empty;

    // SAST, SCA, Misconfiguration, Secret
    public string Category { get; set; } = string.Empty;

    public string Severity { get; set; } = string.Empty;
    public decimal? CvssScore { get; set; }

    // Etkilenen paket bilgileri
    public string PackageName { get; set; } = string.Empty;

    public string InstalledVersion { get; set; } = string.Empty;

    public string FixedVersion { get; set; } = string.Empty;

    // Open, Resolved, FalsePositive
    public string Status { get; set; } = "Open";

    public string Confidence { get; set; } = string.Empty;

    public string Impact { get; set; } = string.Empty;

    public string Cwe { get; set; } = string.Empty;

    public string Owasp { get; set; } = string.Empty;

    public string VulnerabilityClass { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;
}
