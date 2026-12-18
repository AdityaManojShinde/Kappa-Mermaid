import { describeDiagram } from '#lib/util/diagramTypes.js';
import { getSampleDiagrams, type SampleExample } from '#lib/util/mermaid.js';

export type DiagramReferenceCategory =
  | 'Core Diagrams'
  | 'Software & Architecture'
  | 'Data & Analytics'
  | 'Planning & Process'
  | 'Grammars & Data Formats'
  | 'Configuration';

export const DIAGRAM_REFERENCE_CATEGORIES: readonly DiagramReferenceCategory[] = [
  'Core Diagrams',
  'Software & Architecture',
  'Data & Analytics',
  'Planning & Process',
  'Grammars & Data Formats',
  'Configuration'
] as const;

export interface SyntaxSnippet {
  code: string;
  label: string;
}

export interface DiagramReferenceEntry {
  aliases: readonly string[];
  category: DiagramReferenceCategory;
  examples: readonly SampleExample[];
  id: string;
  summary: string;
  syntaxSnippets: readonly SyntaxSnippet[];
  title: string;
  v13Notes: readonly string[];
}

interface ReferenceMeta {
  aliases?: readonly string[];
  category: DiagramReferenceCategory;
  fallbackExamples?: readonly SampleExample[];
  id: string;
  sampleKey?: string;
  summary: string;
  syntaxSnippets: readonly SyntaxSnippet[];
  title: string;
  v13Notes: readonly string[];
}

const REFERENCE_DEFINITIONS: readonly ReferenceMeta[] = [
  {
    aliases: ['flowchart-v2', 'flowchart-elk', 'graph'],
    category: 'Core Diagrams',
    id: 'flowchart',
    sampleKey: 'Flowchart',
    summary:
      'Directed graphs, decision trees, and pipelines supporting subgraphs, v13 expanded shapes, Iconify icons, and multiple layout engines.',
    syntaxSnippets: [
      {
        code: 'flowchart TD\n  Start([Start]) --> Check{Valid?}\n  Check -->|Yes| Run[Execute]\n  Check -->|No| Err[Abort]',
        label: 'Basic directional flow'
      },
      {
        code: 'A@{ shape: cyl, label: "Postgres DB" }\nB@{ shape: cloud, label: "Edge" }\nA <--> B',
        label: 'v13 expanded node shape (@{ shape })'
      },
      {
        code: 'subgraph Worker["Worker Pool"]\n  direction LR\n  Q[Queue] --> W[Worker]\nend',
        label: 'Subgraph with direction'
      }
    ],
    title: 'Flowchart',
    v13Notes: [
      'Supports layered, elk, tidy-tree, and grid layouts.',
      'Supports native ASCII/Unicode rendering via format: "ascii".',
      'v13 groupTitlePosition and lineHops control subgraph labels and edge crossings.'
    ]
  },
  {
    aliases: ['sequenceDiagram'],
    category: 'Core Diagrams',
    id: 'sequence',
    sampleKey: 'Sequence',
    summary:
      'Interaction timelines across actors and services with activations, alt/opt/loop/par blocks, notes, and autonumbering.',
    syntaxSnippets: [
      {
        code: 'sequenceDiagram\n  autonumber\n  actor User\n  participant API\n  User->>+API: POST /jobs\n  API-->>-User: 202 Accepted',
        label: 'Actors, activation & autonumber'
      },
      {
        code: 'alt Valid token\n  API->>DB: Query\nelse Expired\n  API-->>Client: 401 Unauthorized\nend',
        label: 'Conditional alt/else block'
      },
      {
        code: 'Note over Client,API: Mutual TLS handshake',
        label: 'Spanning note'
      }
    ],
    title: 'Sequence',
    v13Notes: [
      'Supports native ASCII/Unicode text output in Mermaid v13.',
      'Configure actorMargin, mirrorActors, and messageAlign in config.sequence.'
    ]
  },
  {
    aliases: ['classDiagram'],
    category: 'Software & Architecture',
    id: 'class',
    sampleKey: 'Class',
    summary:
      'Object-oriented models depicting classes, visibility, attributes, methods, generics, namespaces, and UML relationships.',
    syntaxSnippets: [
      {
        code: 'classDiagram\n  class Repository~T~ {\n    +findById(id: string) T\n    -cache: Map\n  }\n  Service --> Repository : uses',
        label: 'Generic class & visibility'
      },
      {
        code: 'Animal <|-- Duck : inheritance\nCar *-- Engine : composition\nTeam o-- Player : aggregation',
        label: 'UML relationships'
      }
    ],
    title: 'Class',
    v13Notes: [
      'Supports layered and elk layouts plus hierarchicalNamespaces.',
      'Edge curves configurable via class.curve and top-level curve.'
    ]
  },
  {
    aliases: ['stateDiagram', 'stateDiagram-v2'],
    category: 'Core Diagrams',
    id: 'state',
    sampleKey: 'State',
    summary:
      'Finite state machines with start/end pseudostates, composite states, concurrency dividers, choice diamonds, and fork/join bars.',
    syntaxSnippets: [
      {
        code: 'stateDiagram-v2\n  [*] --> Idle\n  Idle --> Running : start\n  Running --> [*]',
        label: 'Basic state transitions'
      },
      {
        code: 'state Active {\n  [*] --> Polling\n  --\n  [*] --> Heartbeat\n}',
        label: 'Composite & concurrent regions'
      },
      {
        code: 'state check <<choice>>\nProcess --> check\ncheck --> Done : ok\ncheck --> Retry : fail',
        label: 'Choice pseudostate'
      }
    ],
    title: 'State',
    v13Notes: [
      'Supports groupTitlePosition ("top-left" | "top-center" | "top-right" | "auto").',
      'Supports curve selection and ASCII/Unicode export.'
    ]
  },
  {
    aliases: ['erDiagram'],
    category: 'Software & Architecture',
    id: 'er',
    sampleKey: 'Entity Relationship',
    summary:
      'Database entity-relationship schemas with crow-foot cardinality notation, typed attributes, PK/FK/UK keys, and comments.',
    syntaxSnippets: [
      {
        code: 'erDiagram\n  USER ||--o{ ORDER : places\n  USER {\n    uuid id PK\n    string email UK\n  }',
        label: 'Entity & one-to-many relation'
      },
      {
        code: 'ORDER ||--|{ LINE_ITEM : contains\nPRODUCT |o..o{ LINE_ITEM : referenced_in',
        label: 'Identifying vs non-identifying links'
      }
    ],
    title: 'Entity Relationship',
    v13Notes: [
      'Supports layoutDirection ("TB" | "BT" | "LR" | "RL") and groupTitlePosition.',
      'Supports native ASCII/Unicode ER table rendering.'
    ]
  },
  {
    aliases: ['c4beta', 'C4Context', 'C4Container', 'C4Component'],
    category: 'Software & Architecture',
    id: 'c4',
    sampleKey: 'C4',
    summary:
      'Software architecture diagrams across Context, Container, Component, Dynamic, and Deployment levels using C4 notation.',
    syntaxSnippets: [
      {
        code: 'C4Context\n  Person(user, "Customer", "Uses web app")\n  System(app, "Kappa Studio", "Offline diagrammer")\n  Rel(user, app, "Creates diagrams")',
        label: 'C4 Context diagram'
      },
      {
        code: 'Container_Boundary(b1, "Core") {\n  Container(web, "SPA", "Svelte 5", "UI")\n  ContainerDb(db, "IndexedDB", "Browser", "Workspace")\n  Rel(web, db, "Persists")',
        label: 'Container boundary'
      }
    ],
    title: 'C4 Model',
    v13Notes: [
      'Supports both classic C4Context/C4Container and v13 c4beta syntax.',
      'Customize wrap, c4ShapeInRow, and stereotype visibility in config.c4 / config.c4beta.'
    ]
  },
  {
    aliases: ['architecture-beta'],
    category: 'Software & Architecture',
    id: 'architecture',
    sampleKey: 'Architecture',
    summary:
      'Cloud and distributed system topology with nested groups, service icons (logos/fa), storage/server nodes, junctions, and directional ports.',
    syntaxSnippets: [
      {
        code: 'architecture-beta\n  group api(cloud)[API Tier]\n  service web(server)[Gateway] in api\n  service db(database)[Storage] in api\n  web:R --> L:db',
        label: 'Group, services & port edges'
      },
      {
        code: 'junction hub\nedge:R --> L:hub\nhub:T --> B:workerA\nhub:B --> T:workerB',
        label: 'Routing through a junction'
      }
    ],
    title: 'Architecture',
    v13Notes: [
      'Embeds bundled @iconify-json packs (logos, fa, fas, material-icon-theme) directly into SVGs offline.',
      'Supports directional port connectors (:L, :R, :T, :B).'
    ]
  },
  {
    aliases: ['block-beta'],
    category: 'Software & Architecture',
    id: 'block',
    sampleKey: 'Block',
    summary:
      'Grid-aligned block diagrams with explicit column spans, nested composite blocks, block arrows, and space placeholders.',
    syntaxSnippets: [
      {
        code: 'block-beta\n  columns 3\n  Frontend["Web UI"] space Backend["API"]\n  Frontend --> Backend',
        label: 'Column-aligned blocks'
      },
      {
        code: 'block:tier:2\n  columns 2\n  A["Worker 1"] B["Worker 2"]\nend',
        label: 'Nested block with column span'
      }
    ],
    title: 'Block',
    v13Notes: [
      'Deterministic column grid layout controlled via `columns <n>` and `:span` suffixes.',
      'Supports ASCII/Unicode rendering.'
    ]
  },
  {
    aliases: ['requirementDiagram'],
    category: 'Software & Architecture',
    id: 'requirement',
    sampleKey: 'Requirement',
    summary:
      'SysML-style engineering specifications linking functional/performance/interface requirements with verification methods and traceability edges.',
    syntaxSnippets: [
      {
        code: 'requirementDiagram\n  requirement offline_cap {\n    id: REQ-1\n    text: Work 100% offline\n    risk: low\n    verifymethod: test\n  }\n  element sw {\n    type: service-worker\n  }\n  sw - satisfies -> offline_cap',
        label: 'Requirement & satisfies link'
      }
    ],
    title: 'Requirement',
    v13Notes: [
      'Supports traces, derives, satisfies, verifies, refines, and contains relationships.',
      'Supports curve customization via config.requirement.curve.'
    ]
  },
  {
    aliases: ['usecase-beta'],
    category: 'Software & Architecture',
    id: 'usecase',
    sampleKey: 'Use Case',
    summary:
      'UML use case diagrams capturing actors, use case ovals, system boundary packages, and associations/collaborations.',
    syntaxSnippets: [
      {
        code: 'usecase-beta\n  actor User("User")\n  systemBoundary "Workspace"\n    Open("Open Diagram")\n    Export("Export HTML")\n  end\n  User --> Open\n  User --> Export',
        label: 'Actors & systemBoundary'
      }
    ],
    title: 'Use Case',
    v13Notes: [
      'Supports colorScheme: "role" | "rotate" in config.usecase.',
      'Boundaries accept metadata such as Boundary_Name@{ type: package }.'
    ]
  },
  {
    aliases: [],
    category: 'Software & Architecture',
    id: 'eventmodeling',
    sampleKey: 'Event Modeling',
    summary:
      'Event Modeling timelines mapping UI triggers, commands, domain events, read models, processors, and attached data schemas.',
    syntaxSnippets: [
      {
        code: 'eventmodeling\n  tf 01 ui CartUI\n  tf 02 cmd AddItem [[Payload]]\n  tf 03 evt ItemAdded\n  tf 04 rmo CartView ->> 03\n\n  data Payload {\n    sku: "KAPPA-01"\n  }',
        label: 'Timeline frames & data schema'
      }
    ],
    title: 'Event Modeling',
    v13Notes: [
      'First-class in Mermaid v13 with `tf` / `rf` timeline frames and `data { ... }` blocks.',
      'Supports custom rowHeight, padding, and curve in config.eventmodeling.'
    ]
  },
  {
    aliases: ['swimlane-beta'],
    category: 'Planning & Process',
    id: 'swimlane',
    sampleKey: 'Swimlane',
    summary:
      'Cross-functional lane diagrams partitioning workflow nodes across teams, services, or actors while routing cross-lane transitions.',
    syntaxSnippets: [
      {
        code: 'swimlane-beta LR\n  subgraph Client\n    Req[Send Request]\n  end\n  subgraph Server\n    Auth[Validate] --> Work[Process]\n  end\n  Req --> Auth',
        label: 'Horizontal LR swimlanes'
      }
    ],
    title: 'Swimlane',
    v13Notes: [
      'v13 introduces dedicated swimlane layout options: lineHops ("arc" | "gap"), ignoreCrossLaneEdges, optimizeRanksByCrossings, and automaticLaneOrdering.',
      'Also usable on standard flowcharts via layout: "swimlane".'
    ]
  },
  {
    aliases: ['agentflow-beta'],
    category: 'Software & Architecture',
    fallbackExamples: [
      {
        code: `agentflow LR
  flow intake[Intake Agent]
    A[User Prompt] --> B{Intent Classifier}
  end
  flow tools[Tool Execution]
    C[Local Search] --> D[Synthesize]
  end
  B --> C
  B -.- D`,
        isDefault: true,
        title: 'Multi-Agent Tool Routing'
      }
    ],
    id: 'agentflow',
    summary:
      'Agentic orchestration graphs modeling agent flows (`flow ... end`), connectors, sequences (`-->`), failures (`--x`), and references (`-.-`).',
    syntaxSnippets: [
      {
        code: 'agentflow LR\n  flow planner[Planner]\n    A[Goal] --> B[Steps]\n  end\n  B -.- C[Memory]',
        label: 'Flows, sequence & reference links'
      },
      {
        code: 'connector hub[Router]\nA --x Fail[Error Handler]',
        label: 'Connector & failure (--x) link'
      }
    ],
    title: 'Agentflow',
    v13Notes: [
      'New in Mermaid v13 with dedicated `flow`, `connector`, `global`, and `-->` / `--x` / `-.-` edge types.',
      'Configured independently via config.agentflow.'
    ]
  },
  {
    aliases: [],
    category: 'Core Diagrams',
    fallbackExamples: [
      {
        code: `zenuml
  title Offline Render Pipeline
  @Actor User
  @Boundary Studio
  @Database IndexedDB
  User->Studio.edit(code) {
    Studio->IndexedDB.save(code)
    return "Rendered"
  }`,
        isDefault: true,
        title: 'ZenUML Method Call Flow'
      }
    ],
    id: 'zenuml',
    summary:
      'Code-like sequence diagrams using brace-nested method calls, `@Actor` / `@Boundary` / `@Database` stereotypes, and return blocks.',
    syntaxSnippets: [
      {
        code: 'zenuml\n  @Actor Client\n  @Boundary API\n  Client->API.login(creds) {\n    return token\n  }',
        label: 'Nested method call & return'
      },
      {
        code: 'if (isValid) {\n  Service.commit()\n} else {\n  Service.rollback()\n}',
        label: 'Control flow blocks'
      }
    ],
    title: 'ZenUML',
    v13Notes: [
      'Native first-party plugin in Mermaid v13 with SVG and ASCII output support.',
      'Configure mirrorActors, actorMargin, and showSequenceNumbers in config.zenuml.'
    ]
  },
  {
    aliases: [],
    category: 'Data & Analytics',
    id: 'pie',
    sampleKey: 'Pie',
    summary:
      'Proportional circle and donut charts with optional `showData` numeric labels and configurable legend placement.',
    syntaxSnippets: [
      {
        code: 'pie showData\n  title Runtime Breakdown\n  "Parse" : 18\n  "Layout" : 52\n  "Render" : 30',
        label: 'Pie chart with showData'
      }
    ],
    title: 'Pie Chart',
    v13Notes: [
      'v13 config.pie supports donutHole (0..1), legendPosition, and textPosition.',
      'Supports ASCII/Unicode rendering.'
    ]
  },
  {
    aliases: ['xychart-beta'],
    category: 'Data & Analytics',
    id: 'xychart',
    sampleKey: 'XY',
    summary:
      'Cartesian bar and line charts supporting categorical or numeric axes, multiple series, and vertical or horizontal orientation.',
    syntaxSnippets: [
      {
        code: 'xychart-beta\n  title "Throughput"\n  x-axis [Q1, Q2, Q3, Q4]\n  y-axis "Ops/s" 0 --> 100\n  bar [45, 68, 82, 95]\n  line [40, 62, 79, 91]',
        label: 'Combined bar & line chart'
      }
    ],
    title: 'XY Chart',
    v13Notes: [
      'Supports chartOrientation: "vertical" | "horizontal" and showDataLabel in config.xyChart.',
      'Configure axis tick/label rotation via xAxis and yAxis config blocks.'
    ]
  },
  {
    aliases: [],
    category: 'Data & Analytics',
    id: 'quadrantChart',
    sampleKey: 'Quadrant',
    summary:
      'Two-dimensional 2×2 matrix plotting normalized `[x, y]` points across four labeled priority or strategy quadrants.',
    syntaxSnippets: [
      {
        code: 'quadrantChart\n  title Feature Matrix\n  x-axis Low Effort --> High Effort\n  y-axis Low Impact --> High Impact\n  quadrant-1 Strategic\n  quadrant-2 Quick Wins\n  quadrant-3 Fill-ins\n  quadrant-4 Hard Slogs\n  Offline SW: [0.3, 0.9]',
        label: 'Four-quadrant scatter'
      }
    ],
    title: 'Quadrant Chart',
    v13Notes: [
      'Supports per-point styling (`radius: 8, color: #059669`) and axis position options.',
      'Supports ASCII/Unicode grid output.'
    ]
  },
  {
    aliases: ['radar-beta'],
    category: 'Data & Analytics',
    id: 'radar',
    sampleKey: 'Radar',
    summary:
      'Multi-axis radial spider/radar charts comparing named curves across shared dimensions with circular or polygon graticules.',
    syntaxSnippets: [
      {
        code: 'radar-beta\n  title Engine Comparison\n  axis Speed, Memory, Offline, Accuracy\n  curve Kappa{95, 85, 100, 92}\n  showLegend true\n  max 100\n  graticule polygon',
        label: 'Polygon radar chart'
      }
    ],
    title: 'Radar',
    v13Notes: [
      'Supports `graticule polygon | circle`, `ticks`, `min`, `max`, and `curveTension` in config.radar.'
    ]
  },
  {
    aliases: ['sankey-beta'],
    category: 'Data & Analytics',
    id: 'sankey',
    sampleKey: 'Sankey',
    summary:
      'Weighted flow diagrams visualizing resource, energy, or budget conservation across CSV-style `source,target,value` links.',
    syntaxSnippets: [
      {
        code: 'sankey-beta\n  Solar,Grid,40\n  Wind,Grid,35\n  Grid,Residential,45\n  Grid,Industry,30',
        label: 'CSV weighted links'
      }
    ],
    title: 'Sankey',
    v13Notes: [
      'Configure linkColor ("source" | "target" | "gradient"), nodeAlignment, prefix, suffix, and labelStyle in config.sankey.'
    ]
  },
  {
    aliases: ['treemap-beta'],
    category: 'Data & Analytics',
    id: 'treemap',
    sampleKey: 'Treemap',
    summary:
      'Proportional nested rectangles displaying hierarchical numeric values with optional leaf labels and class styling.',
    syntaxSnippets: [
      {
        code: 'treemap-beta\n  "Bundle Size"\n    "Core": 42\n    "Layouts"\n      "ELK": 28\n      "TidyTree": 14',
        label: 'Hierarchical weighted leaves'
      }
    ],
    title: 'Treemap',
    v13Notes: ['Configure showValues, valueFormat, and padding in config.treemap.']
  },
  {
    aliases: ['venn-beta'],
    category: 'Data & Analytics',
    id: 'venn',
    sampleKey: 'Venn',
    summary:
      'Overlapping set diagrams depicting `set` circles, weighted sizes, `union` intersection regions, nested `text` items, and styles.',
    syntaxSnippets: [
      {
        code: 'venn-beta\n  set Fast\n  set Offline\n  set OpenSource\n  union Fast,Offline["Local First"]\n  union Fast,Offline,OpenSource["Kappa"]',
        label: 'Sets and multi-set unions'
      }
    ],
    title: 'Venn',
    v13Notes: [
      'New in Mermaid v13: supports weighted `set Name:weight`, nested `text`, and `style` rules.'
    ]
  },
  {
    aliases: [],
    category: 'Planning & Process',
    id: 'gantt',
    sampleKey: 'Gantt',
    summary:
      'Project scheduling charts with ISO dates, relative `after` dependencies, milestones, active/done/crit task states, and vertical markers.',
    syntaxSnippets: [
      {
        code: 'gantt\n  title Release Plan\n  dateFormat YYYY-MM-DD\n  section Build\n    Engine :done, eng, 2026-01-01, 5d\n    UI :active, after eng, 4d\n    Ship :milestone, after eng, 0d',
        label: 'Sections, dependencies & milestone'
      }
    ],
    title: 'Gantt',
    v13Notes: [
      'v13 honors `now` render option for `today` markers and caps scheduling loop steps via `limits.maxLayoutWork`.'
    ]
  },
  {
    aliases: [],
    category: 'Planning & Process',
    id: 'timeline',
    sampleKey: 'Timeline',
    summary: 'Chronological event strips grouping periods and milestones across named sections.',
    syntaxSnippets: [
      {
        code: 'timeline\n  title Mermaid Evolution\n  section v11-v12\n    2024 : Architecture\n    2025 : Kanban & Packet\n  section v13\n    2026 : Pure SVG & ASCII Engine',
        label: 'Timeline periods & sections'
      }
    ],
    title: 'Timeline',
    v13Notes: ['Supports disableMulticolor and color scale theme variables in config.timeline.']
  },
  {
    aliases: [],
    category: 'Planning & Process',
    id: 'journey',
    sampleKey: 'User Journey',
    summary:
      'Customer experience maps scoring user satisfaction (1–5) per task across workflow sections and participating actors.',
    syntaxSnippets: [
      {
        code: 'journey\n  title Local Editing\n  section Open\n    Launch offline: 5: User\n  section Export\n    Save standalone HTML: 5: User',
        label: 'Scored journey tasks'
      }
    ],
    title: 'User Journey',
    v13Notes: ['Supports actorColours and sectionColours in config.journey.']
  },
  {
    aliases: [],
    category: 'Planning & Process',
    id: 'kanban',
    sampleKey: 'Kanban',
    summary:
      'Column-based work boards tracking cards with priority, ticket IDs, assignees, and WIP metadata across workflow columns.',
    syntaxSnippets: [
      {
        code: 'kanban\n  todo[To Do]\n    t1[Precache assets]@{ assigned: "SW", priority: "High" }\n  done[Done]\n    t2[Uncap limits]',
        label: 'Columns & card metadata'
      }
    ],
    title: 'Kanban',
    v13Notes: [
      'Supports `@{ assigned, ticket, priority }` metadata and `config.kanban.sectionWidth`.'
    ]
  },
  {
    aliases: [],
    category: 'Planning & Process',
    id: 'gitGraph',
    sampleKey: 'Git',
    summary:
      'Branching commit histories with `commit`, `branch`, `checkout`/`switch`, `merge`, `cherry-pick`, and commit tags/types.',
    syntaxSnippets: [
      {
        code: 'gitGraph\n  commit id: "init"\n  branch feat\n  checkout feat\n  commit tag: "v1.0"\n  checkout main\n  merge feat',
        label: 'Branch, tag & merge'
      }
    ],
    title: 'Git Graph',
    v13Notes: [
      'Supports NORMAL, REVERSE, and HIGHLIGHT commit types plus `parallelCommits` in config.gitGraph.'
    ]
  },
  {
    aliases: [],
    category: 'Core Diagrams',
    id: 'mindmap',
    sampleKey: 'Mindmap',
    summary:
      'Indentation-driven radial or tree idea hierarchies with rounded/circle/cloud/hexagon node shapes and embedded icons.',
    syntaxSnippets: [
      {
        code: 'mindmap\n  root((Kappa))\n    Offline\n      Service Worker\n      IndexedDB\n    Export\n      ::icon(fa fa-file)\n      HTML & ASCII',
        label: 'Indented mindmap with shapes'
      }
    ],
    title: 'Mindmap',
    v13Notes: [
      'v13 defaults mindmap layout to built-in `tree` (two-sided tidy tree) with zero external layout dependency.'
    ]
  },
  {
    aliases: ['ishikawa-beta'],
    category: 'Planning & Process',
    id: 'ishikawa',
    sampleKey: 'Ishikawa',
    summary:
      'Fishbone (cause-and-effect) diagrams organizing root causes hierarchically by category around a central problem spine.',
    syntaxSnippets: [
      {
        code: 'ishikawa-beta\n  Build Slow\n  Tooling\n    Cold cache\n    Large assets\n  Network\n    External fetch',
        label: 'Indented fishbone root causes'
      }
    ],
    title: 'Ishikawa (Fishbone)',
    v13Notes: ['Indentation-based cause hierarchy new in Mermaid v13.']
  },
  {
    aliases: ['cynefin-beta'],
    category: 'Planning & Process',
    id: 'cynefin',
    sampleKey: 'Cynefin Framework',
    summary:
      'Sense-making framework categorizing problems into `complex`, `complicated`, `clear`, `chaotic`, and `confusion` domains with transitions.',
    syntaxSnippets: [
      {
        code: 'cynefin-beta\n  title Triage\n  complex\n    "Probe & sense"\n  complicated\n    "Expert analysis"\n  clear\n    "Standard runbook"\n  chaotic\n    "Act immediately"\n  complex --> complicated : "Pattern found"',
        label: 'Domains & transition arrows'
      }
    ],
    title: 'Cynefin Framework',
    v13Notes: ['v13 supports `boundaryAmplitude` and `seed` in config.cynefin.']
  },
  {
    aliases: ['wardley-beta'],
    category: 'Planning & Process',
    id: 'wardley',
    sampleKey: 'Wardley Maps',
    summary:
      'Strategic value-chain maps positioning anchors, components, pipelines, evolution stages, accelerators, and annotations along visibility vs evolution.',
    syntaxSnippets: [
      {
        code: 'wardley-beta\n  title Platform\n  anchor User [0.95, 0.6]\n  component App [0.75, 0.4]\n  component Storage [0.40, 0.8]\n  User -> App\n  App -> Storage\n  evolve App 0.72',
        label: 'Value chain & evolution'
      }
    ],
    title: 'Wardley Maps',
    v13Notes: [
      'New in Mermaid v13 with `pipeline`, `evolution`, `evolve`, `note`, and `annotation` statements.'
    ]
  },
  {
    aliases: ['packet-beta'],
    category: 'Grammars & Data Formats',
    id: 'packet',
    sampleKey: 'Packet',
    summary:
      'Network protocol header bit-layout tables supporting absolute bit ranges (`0-15:`) and relative bit widths (`+8:`).',
    syntaxSnippets: [
      {
        code: 'packet-beta\n  title Frame Header\n  0-15: "Source Port"\n  16-31: "Dest Port"\n  +16: "Length"\n  +16: "Checksum"',
        label: 'Absolute & relative bit fields'
      }
    ],
    title: 'Packet',
    v13Notes: [
      'Supports relative `+N:` bit offsets and `bitsPerRow` / `bitOrder` in config.packet.'
    ]
  },
  {
    aliases: ['treeView-beta'],
    category: 'Grammars & Data Formats',
    id: 'treeView',
    sampleKey: 'TreeView',
    summary:
      'Directory and hierarchy trees with file-type Iconify icons, `:::class` highlights, and inline `## annotation` notes.',
    syntaxSnippets: [
      {
        code: 'treeView-beta\n  kappa/\n    src/\n      service-worker/ ## offline cache\n      lib/\n    package.json',
        label: 'Tree hierarchy & annotations'
      }
    ],
    title: 'TreeView',
    v13Notes: [
      'Supports `showIcons: true`, `defaultIconPack: material-icon-theme`, `filenameIcons`, and `extensionIcons` in config.treeView.'
    ]
  },
  {
    aliases: ['railroad-beta'],
    category: 'Grammars & Data Formats',
    id: 'railroad',
    sampleKey: 'Railroad (IR)',
    summary:
      'Syntax railroad diagrams built directly from IR combinators (`sequence`, `choice`, `optional`, `zeroOrMore`, `oneOrMore`, `terminal`, `nonterminal`).',
    syntaxSnippets: [
      {
        code: 'railroad-beta\n  expr = sequence(nonterminal("term"), zeroOrMore(sequence(terminal("+"), nonterminal("term")))) ;',
        label: 'IR combinator rule'
      }
    ],
    title: 'Railroad (IR)',
    v13Notes: [
      'Shares config.railroad colors, arcRadius, and compactMode across all 4 railroad notations.'
    ]
  },
  {
    aliases: ['railroad-ebnf-beta'],
    category: 'Grammars & Data Formats',
    id: 'railroadEbnf',
    sampleKey: 'Railroad (EBNF)',
    summary:
      'W3C and ISO 14977 EBNF grammar syntax visualizations supporting `|`, `?`, `*`, `+`, `[...]`, and `{...}` repetition.',
    syntaxSnippets: [
      {
        code: 'railroad-ebnf-beta\n  ident = letter, { letter | digit } ;',
        label: 'EBNF grammar rule'
      }
    ],
    title: 'Railroad (EBNF)',
    v13Notes: ['First-class EBNF parser in Mermaid v13 with ASCII/Unicode diagram export.']
  },
  {
    aliases: ['railroad-abnf-beta'],
    category: 'Grammars & Data Formats',
    id: 'railroadAbnf',
    sampleKey: 'Railroad (ABNF)',
    summary:
      'RFC 5234 Augmented BNF syntax diagrams with `/` alternation, `*` repetition, `[optional]`, and character ranges.',
    syntaxSnippets: [
      {
        code: 'railroad-abnf-beta\n  port = 1*5DIGIT',
        label: 'ABNF RFC 5234 rule'
      }
    ],
    title: 'Railroad (ABNF)',
    v13Notes: ['Supports RFC 5234 core rules (`DIGIT`, `ALPHA`, `SP`, `CRLF`) out of the box.']
  },
  {
    aliases: ['railroad-peg-beta'],
    category: 'Grammars & Data Formats',
    id: 'railroadPeg',
    sampleKey: 'Railroad (PEG)',
    summary:
      'Parsing Expression Grammar railroad diagrams with ordered choice `/`, lookahead predicates `&` / `!`, and character classes.',
    syntaxSnippets: [
      {
        code: 'railroad-peg-beta\n  Ident <- !Keyword [a-zA-Z_] [a-zA-Z0-9_]*',
        label: 'PEG rule with lookahead'
      }
    ],
    title: 'Railroad (PEG)',
    v13Notes: ['Supports ordered choice and predicate visualizers in Mermaid v13.']
  },
  {
    aliases: ['json-beta'],
    category: 'Grammars & Data Formats',
    id: 'json',
    sampleKey: 'JSON',
    summary:
      'Structured JSON document visualizer drawing nested objects and arrays as linked key-value node cards with collapsible paths.',
    syntaxSnippets: [
      {
        code: 'json\n  {\n    "studio": "Kappa",\n    "offline": true,\n    "engines": ["layered", "elk", "tidy-tree"]\n  }',
        label: 'Inline JSON object graph'
      }
    ],
    title: 'JSON',
    v13Notes: ['v13 config.json supports `collapseDepth` and `maxValueWidth`.']
  },
  {
    aliases: ['yaml-beta'],
    category: 'Grammars & Data Formats',
    id: 'yaml',
    sampleKey: 'YAML',
    summary:
      'Structured YAML visualizer converting mappings, sequences, and scalars into clean connected box hierarchies.',
    syntaxSnippets: [
      {
        code: 'yaml\n  studio: Kappa\n  offline: true\n  formats:\n    - svg\n    - ascii',
        label: 'YAML mapping & list'
      }
    ],
    title: 'YAML',
    v13Notes: ['Shares box-folding and `maxValueWidth` behavior with JSON diagrams in v13.']
  },
  {
    aliases: ['config.json', 'mermaidConfig', 'frontmatter'],
    category: 'Configuration',
    fallbackExamples: [
      {
        code: `---
config:
  theme: base
  layout: elk
  handDrawn: true
  themeVariables:
    primaryColor: "#dcf2e4"
    primaryTextColor: "#064e3b"
    primaryBorderColor: "#059669"
    lineColor: "#059669"
---
flowchart LR
  Source[Code + Config] --> Engine[Mermaid v13]
  Engine --> SVG[Interactive SVG]
  Engine --> Text[Unicode / ASCII]`,
        isDefault: true,
        title: 'v13 Front Matter Config (ELK + Hand-Drawn + Emerald)'
      },
      {
        code: `%%{init: { "theme": "forest", "flowchart": { "curve": "stepAfter", "nodeSpacing": 40 } }}%%
flowchart TD
  A[Input] --> B[Process]
  B --> C[Output]`,
        title: 'Init Directive Override'
      }
    ],
    id: 'config',
    summary:
      'Mermaid v13 configuration keys for themes (`kappa`, `kappa-dark`, `redux-color`), layouts (`layered`, `elk`, `tidy-tree`, `grid`), `handDrawn`, `ascii` output, `themeVariables`, and uncapped `limits`.',
    syntaxSnippets: [
      {
        code: '{\n  "theme": "kappa",\n  "layout": "elk",\n  "handDrawn": false,\n  "fontFamily": "\\"Recursive Variable\\", sans-serif"\n}',
        label: 'Config JSON: theme, layout & look'
      },
      {
        code: '{\n  "ascii": {\n    "charset": "unicode",\n    "padding": "compact",\n    "maxWidth": 80\n  }\n}',
        label: 'Config JSON: native ASCII/Unicode options'
      },
      {
        code: '{\n  "theme": "base",\n  "themeVariables": {\n    "primaryColor": "#dcf2e4",\n    "primaryTextColor": "#064e3b",\n    "primaryBorderColor": "#059669",\n    "lineColor": "#059669"\n  }\n}',
        label: 'Config JSON: themeVariables (--mermaid-*)'
      },
      {
        code: '{\n  "limits": {\n    "maxSourceLength": 10000000,\n    "maxEdges": 100000,\n    "maxNodes": 100000\n  }\n}',
        label: 'Config JSON: uncapped local limits'
      }
    ],
    title: 'v13 Config Reference',
    v13Notes: [
      'In Mermaid v13, `themeVariables` map directly to `--mermaid-*` CSS custom properties.',
      'Kappa uncaps `limits` (`maxSourceLength`, `maxEdges`, `maxNodes`) locally while preserving safety in shared URLs.',
      'Prefer `themeVariables` over legacy `themeCSS` for full v13 theme derivation.'
    ]
  }
];

const buildCatalog = (): readonly DiagramReferenceEntry[] => {
  const samples = getSampleDiagrams();
  return REFERENCE_DEFINITIONS.map((def) => {
    const sampleList = def.sampleKey ? samples[def.sampleKey] : undefined;
    const examples =
      sampleList && sampleList.length > 0 ? sampleList : (def.fallbackExamples ?? []);
    return {
      aliases: def.aliases ?? [],
      category: def.category,
      examples,
      id: def.id,
      summary: def.summary,
      syntaxSnippets: def.syntaxSnippets,
      title: def.title,
      v13Notes: def.v13Notes
    };
  });
};

export const DIAGRAM_REFERENCE: readonly DiagramReferenceEntry[] = buildCatalog();

const REFERENCE_BY_KEY = new Map<string, DiagramReferenceEntry>();
for (const entry of DIAGRAM_REFERENCE) {
  REFERENCE_BY_KEY.set(entry.id.toLowerCase(), entry);
  for (const alias of entry.aliases) {
    REFERENCE_BY_KEY.set(alias.toLowerCase(), entry);
  }
}

export const findDiagramReference = (
  diagramTypeOrId: string | undefined
): DiagramReferenceEntry | undefined => {
  if (!diagramTypeOrId) {
    return undefined;
  }
  const normalized = describeDiagram(diagramTypeOrId)?.id ?? diagramTypeOrId;
  return (
    REFERENCE_BY_KEY.get(normalized.toLowerCase()) ??
    REFERENCE_BY_KEY.get(diagramTypeOrId.toLowerCase())
  );
};

export const searchDiagramReference = (
  query: string,
  category?: string
): DiagramReferenceEntry[] => {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedCategory =
    category && category !== 'all' ? category.trim().toLowerCase() : undefined;

  return DIAGRAM_REFERENCE.filter((entry) => {
    if (normalizedCategory && entry.category.toLowerCase() !== normalizedCategory) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      entry.id,
      entry.title,
      entry.category,
      entry.summary,
      ...entry.aliases,
      ...entry.v13Notes,
      ...entry.syntaxSnippets.map((snippet) => `${snippet.label} ${snippet.code}`),
      ...entry.examples.map((example) => example.title)
    ]
      .join('\n')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
};

export const getAllDiagramReferenceIds = (): string[] => DIAGRAM_REFERENCE.map((entry) => entry.id);
