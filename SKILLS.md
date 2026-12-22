# Skills for the Unreal Engine 5 asset workflow

Candidates found on 2026-12-22. **None is installed**, and none has been code-reviewed. Except for the first (seen in the
Claude plugin directory), details come from web search summaries, because the listing pages were not reachable. Licenses are
unverified: check each repository's LICENSE before use, and read `SKILL.md` and any scripts before installing.

| Skill | Publisher | Use it for | Status |
|---|---|---|---|
| [Unreal Engine Skills](https://github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin) | Epic Games (partner in the Anthropic directory) | Driving Unreal Editor over MCP: actors, materials, Niagara, Control Rig, Sequencer. Skills: `unreal-mcp`, `unreal-skill`, `create-toolset` | **Recommended first.** Needs a running editor on the same machine. Runs a SessionStart hook |
| [blender-skills](https://skills.sh/arjun988/blender-skills/unreal-export) (`unreal-export`, `export-pipeline`) | arjun988 | FBX export for UE: centimetre scale, UCX collision, LOD and socket names | Recommended for mesh clean-up between download and import |
| [ue5-mcp](https://claudepluginhub.com/plugins/ibrews-ue5-mcp) | ibrews | Single-file UE 5.7/5.8 editor guidance | Alternative to Epic's plugin; do not run both |
| [unreal-engine-skills](https://agentskill.work/en/skills/quodsoler/unreal-engine-skills) | quodsoler | 27 UE C++ skills: gameplay, rendering, networking, animation | Optional, if the project uses C++ |
| [awesome-gamedev-agent-skills](https://claudeskills.info/skills/gamedev-skills/awesome-gamedev-agent-skills/unreal-cpp-gameplay/) | gamedev-skills | UE C++ gameplay and behaviour trees | Optional |

Install Epic's plugin (command as given by its listing):

    /plugin install unreal-engine-skills-for-claude-code@claude-plugins-official

Not found: a skill that covers Poly Haven/ambientCG sourcing and Nanite import end to end. The scripts in this repository
cover the sourcing half.
