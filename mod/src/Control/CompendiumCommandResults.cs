using HotRepl.Control;

namespace ArdenfallCompendium.Control;

public static class CompendiumCommandResults
{
    public static ControlCommandResult<TOutput> Validation<TOutput>(
        ControlCommandContext<TOutput> context,
        string code,
        string message,
        object? details = null
    ) => context.ValidationFailed(code, message, details);

    public static ControlCommandResult<TOutput> Precondition<TOutput>(
        ControlCommandContext<TOutput> context,
        string code,
        string message,
        object? details = null
    ) => context.PreconditionFailed(code, message, details);

    public static ControlCommandResult<TOutput>? RequiredValue<TOutput, TValue>(
        ControlCommandContext<TOutput> context,
        TValue? value,
        string propertyName
    )
        where TValue : struct =>
        value.HasValue
            ? null
            : Validation(
                context,
                propertyName + "Required",
                propertyName + " must be present."
            );
}
