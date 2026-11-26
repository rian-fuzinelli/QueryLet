namespace Querylet.Api.UnitTests;

public sealed class SmokeTests
{
    [Fact]
    public void Test_project_runs() => Assert.True(typeof(Program).Assembly.GetName().Name == "Querylet.Api");
}
