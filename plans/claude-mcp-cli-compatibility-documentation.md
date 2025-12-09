# Plan: Document claude-mcp-cli Compatibility Notes

**Type**: Documentation Improvement
**Priority**: Low
**Status**: Ready for Review
**Issue**: TEST_REPORT.md identified client compatibility quirk with claude-mcp-cli

## Context

Comprehensive testing with claude-mcp-cli revealed what appeared to be Issue #1: "Tools with No Inputs Require Empty Object". However, research into MCP specification and mcp-use framework implementation reveals:

**Finding**: The server implementation is **correct and production-ready**. The behavior is a client compatibility quirk, not a server bug.

### Research Summary

1. **Current Implementation is Correct**:
   - `inputs: []` is the idiomatic pattern in mcp-use framework
   - Properly converts to JSON Schema: `{ "type": "object", "properties": {} }`
   - Follows MCP specification best practices

2. **Root Cause**:
   - claude-mcp-cli sends `null` for tool arguments when `inputs: []`
   - MCP servers expect `{}` (empty object) per JSON Schema spec
   - This is expected behavior across multiple MCP clients

3. **No Code Changes Needed**:
   - All 3 affected tools (get_agent_history, clear_agent_history, list_active_tasks) are implemented correctly
   - Workaround (`-i '{}'`) is the proper way to use claude-mcp-cli with parameterless tools
   - Works correctly in Claude Code/Desktop (the primary use case)

### Affected Tools
- `get_agent_history` - index.ts:46-68
- `clear_agent_history` - index.ts:71-88
- `list_active_tasks` - index.ts:118-135

## Recommendation

**Do NOT change server code**. Instead, document the expected behavior and client compatibility notes.

## Implementation Plan

### Option A: Documentation Update (Recommended)

Add a new section to README.md documenting CLI testing behavior.

**Tasks**:
1. Read current README.md structure
2. Add "Testing with claude-mcp-cli" section
3. Document the `-i '{}'` requirement for parameterless tools
4. Add example commands for each tool
5. Clarify that this is expected behavior, not a bug

**Effort**: 10 minutes
**Files Modified**: README.md
**Testing**: Verify examples work

### Option B: Add Developer Documentation

Create TESTING.md with comprehensive testing guide.

**Tasks**:
1. Create docs/TESTING.md
2. Document testing methodology
3. Include cli usage examples
4. Reference TEST_REPORT.md findings
5. Add troubleshooting section

**Effort**: 20 minutes
**Files Modified**: docs/TESTING.md (new file)
**Testing**: Review for completeness

### Option C: Both Documentation Updates

Combine Options A and B for complete coverage.

**Tasks**:
1. Update README.md with quick reference
2. Create TESTING.md with detailed guide
3. Cross-reference between documents

**Effort**: 25 minutes
**Files Modified**: README.md, docs/TESTING.md
**Testing**: Ensure consistency between docs

## Detailed Implementation (Option A)

### Step 1: Add CLI Testing Section to README

Add after the "Usage" section in README.md:

```markdown
## Testing with claude-mcp-cli

When testing parameterless tools with `claude-mcp-cli`, you must provide an empty object:

```bash
# Correct: Provide empty object for parameterless tools
claude-mcp-cli -s openrouter-agent tool call get_agent_history -i '{}'
claude-mcp-cli -s openrouter-agent tool call list_active_tasks -i '{}'
claude-mcp-cli -s openrouter-agent tool call clear_agent_history -i '{}'

# Incorrect: Omitting -i flag will cause validation error
claude-mcp-cli -s openrouter-agent tool call get_agent_history
# Error: Invalid input: expected record, received null
```

**Why?** The MCP specification requires empty objects `{}` for tools without parameters. Some CLI tools send `null` instead, causing validation errors. This is expected behavior.

**Note**: This limitation only affects CLI testing. When used from Claude Code/Desktop, these tools work correctly without any special handling.

### Testing Tools with Parameters

```bash
# execute_task_autonomously requires task parameter
claude-mcp-cli -s openrouter-agent tool call execute_task_autonomously -i '{"task": "Calculate 2 + 2"}'

# get_task_status requires taskId parameter
claude-mcp-cli -s openrouter-agent tool call get_task_status -i '{"taskId": "some-task-id"}'
```

### Known Limitations

The `execute_task_autonomously` tool requires Claude Code's sampling capability and cannot be tested via claude-mcp-cli. Test this tool directly from Claude Code instead.
```

**Verification**:
- Run each example command to ensure correctness
- Confirm all tools work with provided syntax
- Check that error messages match documentation

### Step 2: Update Package.json Scripts (Optional)

Add npm scripts for common CLI test commands:

```json
{
  "scripts": {
    "test:cli": "claude-mcp-cli -s openrouter-agent tool list",
    "test:history": "claude-mcp-cli -s openrouter-agent tool call get_agent_history -i '{}'",
    "test:tasks": "claude-mcp-cli -s openrouter-agent tool call list_active_tasks -i '{}'"
  }
}
```

**Benefits**:
- Easier testing for contributors
- Documents expected usage
- Standardizes test commands

### Step 3: Reference TEST_REPORT.md

Add note linking to comprehensive test report:

```markdown
See [TEST_REPORT.md](TEST_REPORT.md) for comprehensive test results including validation, error handling, and concurrent request testing.
```

## Non-Goals

- **No code changes** to index.ts (implementation is correct)
- **No schema modifications** (follows MCP spec correctly)
- **No workarounds** in server code (client should handle properly)

## Success Criteria

1. README clearly documents cli testing requirements
2. All example commands are verified working
3. Developers understand this is expected behavior
4. No confusion about "bugs" vs client quirks

## Alternative Considered: Code Changes

**Why rejected**: Research confirmed current implementation follows best practices:

> "Your current implementation follows best practices perfectly! `inputs: []` is the correct and idiomatic way in mcp-use. No changes needed for tools without parameters."

**If we changed the code**:
- Would deviate from MCP best practices
- Might break compatibility with other clients
- Adds complexity for no functional benefit
- The "issue" would remain in other CLI tools

## References

- [MCP Tools Specification](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
- [mcp-use Documentation](https://mcp-framework.com/docs/Tools/tools-overview/)
- Research findings from agents 5fe030cb and 0949dc46
- TEST_REPORT.md (created 2025-12-09)

## Decision

Recommend **Option A** (README update only) because:
- Quick to implement
- Addresses immediate documentation gap
- Keeps docs co-located with code
- Sufficient for current project size

If project grows and attracts more contributors, can expand to Option C later.
