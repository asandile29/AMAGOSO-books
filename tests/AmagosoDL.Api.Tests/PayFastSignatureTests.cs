using System.Security.Cryptography;
using System.Text;
using AmagosoDL.Api.Integrations;

namespace AmagosoDL.Api.Tests;

public class PayFastSignatureTests
{
    [Theory]
    [InlineData("abc-_.XYZ09", "abc-_.XYZ09")]
    [InlineData("a b", "a+b")]
    [InlineData("a~b", "a%7Eb")]                  // PHP urlencode encodes '~'
    [InlineData("x@y.com", "x%40y.com")]
    [InlineData("https://a/b?c=d&e", "https%3A%2F%2Fa%2Fb%3Fc%3Dd%26e")]
    [InlineData("é", "%C3%A9")]                   // per UTF-8 byte, uppercase hex
    public void Encoding_matches_php_urlencode(string input, string expected)
    {
        Assert.Equal(expected, PayFastGateway.PfEncode(input));
    }

    [Fact]
    public void Signature_is_md5_of_ordered_pairs_plus_passphrase_skipping_empty_values()
    {
        var fields = new List<KeyValuePair<string, string>>
        {
            new("merchant_id", "10000100"),
            new("merchant_key", "46f0cd694581a"),
            new("name_last", ""),                 // empty values are not signed
            new("amount", "100.00"),
            new("item_name", "Amagoso Books: Test Book"),
        };
        var expectedInput = "merchant_id=10000100&merchant_key=46f0cd694581a&amount=100.00&item_name=Amagoso+Books%3A+Test+Book&passphrase=jt7NOE43FZPn";
        var expected = Convert.ToHexString(MD5.HashData(Encoding.UTF8.GetBytes(expectedInput))).ToLowerInvariant();

        Assert.Equal(expected, PayFastGateway.Sign(fields, "jt7NOE43FZPn"));
    }

    [Fact]
    public void Field_order_and_passphrase_change_the_signature()
    {
        var a = new List<KeyValuePair<string, string>> { new("a", "1"), new("b", "2") };
        var b = new List<KeyValuePair<string, string>> { new("b", "2"), new("a", "1") };
        Assert.NotEqual(PayFastGateway.Sign(a, null), PayFastGateway.Sign(b, null));
        Assert.NotEqual(PayFastGateway.Sign(a, null), PayFastGateway.Sign(a, "secret"));
    }
}
