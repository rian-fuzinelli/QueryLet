using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;

namespace Querylet.Api.UnitTests.Architecture;

/// <summary>
/// A module may use another module only through its <c>Contracts</c> namespace (principle III, ADR-0009).
/// Reads the type references of each compiled type from the assembly metadata.
/// </summary>
public sealed class ModuleBoundaryTests
{
    private const string ModulesPrefix = "Querylet.Api.Modules.";

    [Fact]
    public void Modules_only_reference_each_others_contracts()
    {
        var assembly = typeof(Program).Assembly;
        using var stream = File.OpenRead(assembly.Location);
        using var pe = new PEReader(stream);
        var metadata = pe.GetMetadataReader();

        var violations = new List<string>();
        foreach (var handle in metadata.TypeDefinitions)
        {
            var type = metadata.GetTypeDefinition(handle);
            var ownerModule = ModuleOf(NamespaceOf(metadata, type));
            if (ownerModule is null)
            {
                continue;
            }

            foreach (var method in type.GetMethods())
            {
                var body = metadata.GetMethodDefinition(method).RelativeVirtualAddress;
                if (body == 0)
                {
                    continue;
                }

                var il = pe.GetMethodBody(body).GetILReader();
                while (il.RemainingBytes > 0)
                {
                    var opCode = ReadOpCode(ref il);
                    if (opCode.OperandType is System.Reflection.Emit.OperandType.InlineType or System.Reflection.Emit.OperandType.InlineTok
                        or System.Reflection.Emit.OperandType.InlineMethod or System.Reflection.Emit.OperandType.InlineField)
                    {
                        var token = il.ReadInt32();
                        var referenced = ReferencedNamespace(assembly, token);
                        Check(ownerModule, metadata.GetString(type.Name), referenced, violations);
                    }
                    else
                    {
                        Skip(ref il, opCode);
                    }
                }
            }
        }

        Assert.Empty(violations.Distinct());
    }

    private static void Check(string ownerModule, string typeName, string? referencedNamespace, List<string> violations)
    {
        var targetModule = ModuleOf(referencedNamespace);
        if (targetModule is null || targetModule == ownerModule)
        {
            return;
        }

        var allowed = referencedNamespace!.StartsWith($"{ModulesPrefix}{targetModule}.Contracts", StringComparison.Ordinal);
        if (!allowed)
        {
            violations.Add($"{ownerModule}.{typeName} -> {referencedNamespace}");
        }
    }

    /// <summary>Nested types (async state machines, lambdas) have no namespace of their own; use the outermost type's.</summary>
    private static string NamespaceOf(MetadataReader metadata, TypeDefinition type)
    {
        while (type.IsNested)
        {
            type = metadata.GetTypeDefinition(type.GetDeclaringType());
        }

        return metadata.GetString(type.Namespace);
    }

    private static string? ModuleOf(string? ns)
    {
        if (ns is null || !ns.StartsWith(ModulesPrefix, StringComparison.Ordinal))
        {
            return null;
        }

        var rest = ns[ModulesPrefix.Length..];
        var dot = rest.IndexOf('.', StringComparison.Ordinal);
        return dot < 0 ? rest : rest[..dot];
    }

    private static string? ReferencedNamespace(Assembly assembly, int token)
    {
        try
        {
            var member = assembly.ManifestModule.ResolveMember(token);
            return member switch
            {
                Type type => type.Namespace,
                MethodBase method => method.DeclaringType?.Namespace,
                FieldInfo field => field.DeclaringType?.Namespace,
                _ => null,
            };
        }
        catch (ArgumentException)
        {
            return null;
        }
    }

    private static readonly Dictionary<short, System.Reflection.Emit.OpCode> OpCodes = typeof(System.Reflection.Emit.OpCodes)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Select(f => (System.Reflection.Emit.OpCode)f.GetValue(null)!)
        .ToDictionary(o => o.Value);

    private static System.Reflection.Emit.OpCode ReadOpCode(ref BlobReader il)
    {
        short value = il.ReadByte();
        if (value == 0xFE)
        {
            value = unchecked((short)(0xFE00 | il.ReadByte()));
        }

        return OpCodes[value];
    }

    private static void Skip(ref BlobReader il, System.Reflection.Emit.OpCode opCode)
    {
        switch (opCode.OperandType)
        {
            case System.Reflection.Emit.OperandType.InlineNone:
                break;
            case System.Reflection.Emit.OperandType.ShortInlineBrTarget:
            case System.Reflection.Emit.OperandType.ShortInlineI:
            case System.Reflection.Emit.OperandType.ShortInlineVar:
                il.ReadByte();
                break;
            case System.Reflection.Emit.OperandType.InlineVar:
                il.ReadInt16();
                break;
            case System.Reflection.Emit.OperandType.InlineI8:
            case System.Reflection.Emit.OperandType.InlineR:
                il.ReadInt64();
                break;
            case System.Reflection.Emit.OperandType.InlineSwitch:
                var count = il.ReadInt32();
                for (var i = 0; i < count; i++)
                {
                    il.ReadInt32();
                }

                break;
            default:
                il.ReadInt32();
                break;
        }
    }
}
