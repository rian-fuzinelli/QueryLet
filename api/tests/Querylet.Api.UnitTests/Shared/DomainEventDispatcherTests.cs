using Microsoft.Extensions.DependencyInjection;
using Querylet.Api.Shared.Events;

namespace Querylet.Api.UnitTests.Shared;

public sealed class DomainEventDispatcherTests
{
    private sealed record SomethingHappened(string What) : IDomainEvent;

    private sealed class Recorder
    {
        public List<string> Calls { get; } = [];
    }

    private sealed class FirstHandler(Recorder recorder) : IDomainEventSubscriber<SomethingHappened>
    {
        public Task HandleAsync(SomethingHappened domainEvent, CancellationToken cancellationToken)
        {
            recorder.Calls.Add("first:" + domainEvent.What);
            return Task.CompletedTask;
        }
    }

    private sealed class SecondHandler(Recorder recorder) : IDomainEventSubscriber<SomethingHappened>
    {
        public Task HandleAsync(SomethingHappened domainEvent, CancellationToken cancellationToken)
        {
            recorder.Calls.Add("second:" + domainEvent.What);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task Runs_every_handler_in_registration_order()
    {
        var recorder = new Recorder();
        await using var services = new ServiceCollection()
            .AddSingleton(recorder)
            .AddScoped<IDomainEventSubscriber<SomethingHappened>, FirstHandler>()
            .AddScoped<IDomainEventSubscriber<SomethingHappened>, SecondHandler>()
            .BuildServiceProvider();

        await new DomainEventDispatcher(services).DispatchAsync(new SomethingHappened("x"), TestContext.Current.CancellationToken);

        Assert.Equal(["first:x", "second:x"], recorder.Calls);
    }

    [Fact]
    public async Task Event_without_handlers_is_fine()
    {
        await using var services = new ServiceCollection().BuildServiceProvider();

        await new DomainEventDispatcher(services).DispatchAsync(new SomethingHappened("x"), TestContext.Current.CancellationToken);
    }
}
