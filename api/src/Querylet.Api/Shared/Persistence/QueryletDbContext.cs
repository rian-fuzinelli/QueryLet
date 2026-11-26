using Microsoft.EntityFrameworkCore;

namespace Querylet.Api.Shared.Persistence;

/// <summary>One context for the whole API. Each module adds its own entity configurations (ADR-0009).</summary>
public sealed class QueryletDbContext(DbContextOptions<QueryletDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(QueryletDbContext).Assembly);
        SnakeCaseConvention.Apply(modelBuilder);
    }
}
