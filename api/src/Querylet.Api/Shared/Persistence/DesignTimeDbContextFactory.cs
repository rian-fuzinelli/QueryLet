using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Querylet.Api.Shared.Persistence;

/// <summary>Lets <c>dotnet ef</c> build the model without starting the app or reaching a database.</summary>
internal sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<QueryletDbContext>
{
    public QueryletDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<QueryletDbContext>()
            .UseNpgsql("Host=localhost;Database=querylet_design")
            .Options);
}
