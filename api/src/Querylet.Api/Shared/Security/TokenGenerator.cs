using System.Buffers.Text;
using System.Security.Cryptography;

namespace Querylet.Api.Shared.Security;

public static class TokenGenerator
{
    public const int ShareTokenBytes = 32;

    /// <summary>256 random bits, URL-safe, 43 characters.</summary>
    public static string NewShareToken() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(ShareTokenBytes));
}
