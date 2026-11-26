namespace Querylet.Api.Shared.Events;

/// <summary>Something that happened in one module that others may react to, in the same transaction.</summary>
public interface IDomainEvent;

public interface IDomainEventSubscriber<in TEvent>
    where TEvent : IDomainEvent
{
    Task HandleAsync(TEvent domainEvent, CancellationToken cancellationToken);
}

public interface IDomainEventDispatcher
{
    Task DispatchAsync<TEvent>(TEvent domainEvent, CancellationToken cancellationToken)
        where TEvent : IDomainEvent;
}

/// <summary>Runs every subscriber of an event, in registration order (ADR-0009).</summary>
public sealed class DomainEventDispatcher(IServiceProvider services) : IDomainEventDispatcher
{
    public async Task DispatchAsync<TEvent>(TEvent domainEvent, CancellationToken cancellationToken)
        where TEvent : IDomainEvent
    {
        foreach (var subscriber in services.GetServices<IDomainEventSubscriber<TEvent>>())
        {
            await subscriber.HandleAsync(domainEvent, cancellationToken);
        }
    }
}
