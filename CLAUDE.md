# Motia Project Guide for Claude Code & Claude AI

This project uses **Motia** - a framework for building event-driven, type-safe backend systems.

## 📚 Important: Read the Comprehensive Guides

This project has detailed development guides in **`.cursor/rules/`** directory. These markdown files (`.mdc`) contain complete patterns, examples, and type definitions.

**Before writing any Motia code, read the relevant guides from `.cursor/rules/`**

### For Claude Code Users

**A pre-configured subagent is ready!** 

The `motia-developer` subagent in `.claude/agents/` automatically references all 11 cursor rules when coding.

Use it: `/agents` → select `motia-developer`

Learn more: [Claude Code Subagents Docs](https://docs.claude.com/en/docs/claude-code/sub-agents)

### For Claude AI Assistant (Chat)

Explicitly reference cursor rules in your prompts:

```
Read .cursor/rules/motia/api-steps.mdc and create an API endpoint 
for user registration following the patterns shown.
```

## Quick Reference

See `AGENTS.md` in this directory for a quick overview and links to specific guides.

**Important**: Motia discovers steps from the `/src` folder.

## Key Commands

```bash
bun run dev              # Start development server (with hot reload)
bun run start            # Start production server (without hot reload)
bun run generate-types   # Regenerate TypeScript types
```

---

**Remember**: The `.cursor/rules/` directory is your primary reference. Read the relevant guide before implementing any Motia pattern.
