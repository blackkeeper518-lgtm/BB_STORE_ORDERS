import { useEffect, useMemo, useRef, useState } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-bash";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Clipboard,
  Copy,
  Code2,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  GripVertical,
  Maximize2,
  Minimize2,
  Move,
  Pin,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";

type CodeFile = {
  id: string;
  workspace_id: string;
  folder_id: string | null;
  title: string;
  slug: string;
  path: string;
  language: string;
  kind: string;
  content: string;
  version: number;
  size_bytes: number;
  is_favorite: boolean;
  updated_at: string;
};
type FolderItem = {
  id: string;
  name: string;
  slug?: string;
  parent_id?: string | null;
  sort_order?: number;
};
type Block = {
  id: string;
  fileId: string | null;
  title: string;
  language: string;
  content: string;
  version: number;
  dirty: boolean;
  folderId: string;
  path: string;
  fileName: string;
};
type SaveCardState = {
  blockId: string;
  fileName: string;
  folderName: string;
  version: number;
  lines: number;
  savedAt: string;
};
type Asset = {
  id: string;
  folder_id: string | null;
  title: string;
  path: string;
  mime_type: string;
  size_bytes: number;
  public_url: string;
  created_at: string;
};

const blockLanguages = [
  "javascript",
  "typescript",
  "json",
  "sql",
  "markdown",
  "html",
  "css",
  "bash",
  "text",
];
const codeVars = {
  "--code-background": "#050505",
  "--code-foreground": "#e6edf3",
  "--code-keyword": "#c084fc",
  "--code-function": "#67e8f9",
  "--code-string": "#86efac",
  "--code-number": "#fbbf24",
  "--code-comment": "#718096",
  "--code-variable": "#93c5fd",
  "--code-property": "#7dd3fc",
  "--code-operator": "#f472b6",
  "--code-boolean": "#fb923c",
  "--code-type": "#c4b5fd",
  "--code-regex": "#bef264",
} as React.CSSProperties;

function prismLanguage(language: string) {
  if (language === "typescript") return Prism.languages.typescript;
  if (language === "json") return Prism.languages.json;
  if (language === "sql") return Prism.languages.sql;
  if (language === "bash") return Prism.languages.bash;
  if (language === "html" || language === "markdown")
    return Prism.languages.markup;
  if (language === "css") return Prism.languages.css;
  return Prism.languages.javascript;
}
function highlight(code: string, language: string) {
  if (language === "text")
    return code.replace(
      /[&<>]/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char] || char,
    );
  return Prism.highlight(code, prismLanguage(language), language);
}
function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9ก-๙]+/gi, "-")
      .replace(/(^-|-$)/g, "") || `block-${Date.now()}`
  );
}
function fileNameFor(block: Block) {
  return (
    block.fileName ||
    `${slugify(block.title)}.${block.language === "javascript" ? "js" : block.language}`
  );
}
function makeBlock(file?: CodeFile, index = 0): Block {
  const name = file?.path?.split("/").pop() || "";
  return {
    id: file?.id ?? `scratch-${Date.now()}-${index}`,
    fileId: file?.id ?? null,
    title:
      file?.title ??
      (index === 0 ? "Main Logic Block" : `UNTITLED BLOCK ${index + 1}`),
    language: file?.language || "javascript",
    content: file?.content ?? "",
    version: file?.version ?? 0,
    dirty: false,
    folderId: file?.folder_id ?? "",
    path: file?.path ?? "",
    fileName: name,
  };
}
function folderLabel(folders: FolderItem[], id: string) {
  return (
    folders.find((folder) => folder.id === id)?.name || "Unsorted / Drafts"
  );
}
function timeLabel(value: string) {
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

function CodeBlock({
  block,
  blockNumber,
  accent,
  autoFocus,
  onChange,
  onTitle,
  onLanguage,
  onRemove,
  onSave,
  onCopy,
  onDownload,
  onDuplicate,
  onMove,
  onMoveUp,
  onMoveDown,
  expanded,
  onToggle,
}: {
  block: Block;
  blockNumber: number;
  accent: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onTitle: (value: string) => void;
  onLanguage: (value: string) => void;
  onRemove: () => void;
  onSave: () => void;
  onCopy: () => void;
  onDownload: () => void;
  onDuplicate: () => void;
  onMove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const [focused, setFocused] = useState(false);
  const lines = Math.max(1, block.content.split("\n").length);
  const highlighted = highlight(block.content || " ", block.language);
  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);
  const syncScroll = () => {
    if (textareaRef.current && preRef.current) {
      preRef.current.scrollTop = textareaRef.current.scrollTop;
      preRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };
  const editorStyle = {
    ...codeVars,
    "--app-accent": accent,
    "--code-cursor": accent,
    "--code-selection": `${accent}44`,
  } as React.CSSProperties;
  return (
    <section
      data-block-id={block.id}
      className={`overflow-hidden rounded-2xl border bg-[#080808] shadow-2xl transition ${focused ? "border-cyan-300/55 shadow-cyan-950/25" : "border-white/10"}`}
      style={editorStyle}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#101010] px-3 py-2.5">
        <GripVertical className="h-4 w-4 text-slate-600" />
        <span className="font-mono text-[10px] tracking-[.18em] text-cyan-300/70">
          BLOCK {String(blockNumber).padStart(2, "0")}
        </span>
        <Input
          value={block.title}
          onChange={(event) => onTitle(event.target.value)}
          className="h-8 min-w-[170px] flex-1 border-white/10 bg-transparent px-2 font-mono text-xs font-semibold text-slate-100 sm:max-w-[300px]"
          aria-label="ชื่อ Block"
        />
        <select
          value={block.language}
          onChange={(event) => onLanguage(event.target.value)}
          className="h-8 rounded-md border border-white/10 bg-[#151515] px-2 font-mono text-[11px] text-slate-200"
        >
          {blockLanguages.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <Badge className="border-white/10 bg-white/5 font-mono text-[10px] text-slate-400">
          {lines} lines
        </Badge>
        {block.dirty ? (
          <span className="text-[10px] font-semibold text-amber-300">
            UNSAVED
          </span>
        ) : (
          <span className="text-[10px] font-semibold text-emerald-300/80">
            SAVED
          </span>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={onToggle}
            className="h-8 px-2 text-slate-400 hover:text-white"
            title={expanded ? "ย่อ" : "ขยาย"}
          >
            {expanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onToggle}
            className="h-8 px-2 text-slate-500 hover:text-white"
            title={expanded ? "ปิดการ์ด" : "เปิดการ์ด"}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onDuplicate}
            className="h-8 px-2 text-slate-400 hover:text-white"
            title="Duplicate"
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onMove}
            className="h-8 px-2 text-slate-400 hover:text-white"
            title="Move to Folder"
          >
            <Move className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onMoveUp}
            className="hidden h-8 px-2 text-slate-400 hover:text-white sm:inline-flex"
            title="เลื่อนขึ้น"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onMoveDown}
            className="hidden h-8 px-2 text-slate-400 hover:text-white sm:inline-flex"
            title="เลื่อนลง"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onCopy}
            className="h-8 px-2 text-slate-400 hover:text-white"
            title="คัดลอก"
          >
            <Clipboard className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onDownload}
            className="h-8 px-2 text-slate-400 hover:text-white"
            title="ดาวน์โหลด"
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onSave}
            disabled={!block.dirty && Boolean(block.fileId)}
            className="h-8 px-2 text-emerald-300 hover:text-emerald-100"
            title="Save"
          >
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onRemove}
            className="h-8 px-2 text-rose-300 hover:text-rose-100"
            title="ลบ"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
      {expanded ? (
        <div className="relative flex min-h-[260px] max-h-[680px] resize-y overflow-hidden bg-[var(--code-background)]">
          <div
            aria-hidden
            className="select-none border-r border-white/10 bg-[#070707] px-3 py-4 text-right font-mono text-xs leading-6 text-slate-600"
          >
            {Array.from({ length: lines }, (_, index) => (
              <div key={index}>{index + 1}</div>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <pre
              ref={preRef}
              aria-hidden
              className="pointer-events-none absolute inset-0 m-0 overflow-auto whitespace-pre p-4 font-mono text-xs leading-6 text-[var(--code-foreground)] [&_.token.boolean]:text-[var(--code-boolean)] [&_.token.comment]:text-[var(--code-comment)] [&_.token.function]:text-[var(--code-function)] [&_.token.keyword]:text-[var(--code-keyword)] [&_.token.number]:text-[var(--code-number)] [&_.token.operator]:text-[var(--code-operator)] [&_.token.property]:text-[var(--code-property)] [&_.token.regex]:text-[var(--code-regex)] [&_.token.string]:text-[var(--code-string)] [&_.token.class-name]:text-[var(--code-type)]"
              dangerouslySetInnerHTML={{ __html: highlighted }}
            />
            <textarea
              ref={textareaRef}
              value={block.content}
              onChange={(event) => onChange(event.target.value)}
              onScroll={syncScroll}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              spellCheck={false}
              className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-4 font-mono text-xs leading-6 text-transparent caret-[var(--code-cursor)] outline-none selection:bg-[var(--code-selection)]"
              aria-label={`${block.title} code editor`}
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          className="block w-full border-t border-white/5 px-4 py-3 text-left font-mono text-xs text-slate-500 hover:bg-white/[.03] hover:text-slate-300"
        >
          {lines} lines · คลิกเพื่อเปิดการ์ด
        </button>
      )}
    </section>
  );
}

export function Room5CodeStudio({
  api,
  workspaceId,
  files,
  folders,
  assets = [],
  onChanged,
}: {
  api: any;
  workspaceId: string | null;
  files: CodeFile[];
  folders: FolderItem[];
  assets?: Asset[];
  onChanged: () => Promise<void>;
}) {
  const { theme } = useGlobalThemeRuntime();
  const accent = theme?.accent || "#22d3ee";
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [picker, setPicker] = useState<string | null>(null);
  const [saveCards, setSaveCards] = useState<Record<string, SaveCardState>>({});
  const [pinned, setPinned] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("room5-pinned-folders") || "[]"),
  );
  const [recent, setRecent] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem("room5-recent-folders") || "[]"),
  );
  const [folderName, setFolderName] = useState("");
  const [draggedBlock, setDraggedBlock] = useState<string | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [folderOpen, setFolderOpen] = useState(false);
  const [assetBusy, setAssetBusy] = useState(false);
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    setBlocks((current) => {
      const incoming = files.map((file, index) => {
        const old = current.find((item) => item.fileId === file.id);
        return old?.dirty ? old : makeBlock(file, index);
      });
      return incoming.length ? incoming : [makeBlock(undefined, 0)];
    });
  }, [files]);
  useEffect(() => {
    if (!activeBlockId && blocks[0]) setActiveBlockId(blocks[0].id);
    else if (
      activeBlockId &&
      !blocks.some((block) => block.id === activeBlockId)
    )
      setActiveBlockId(blocks[0]?.id ?? null);
  }, [blocks, activeBlockId]);
  useEffect(() => {
    if (!pendingFocus.current) return;
    const id = pendingFocus.current;
    const timer = window.setTimeout(() => {
      const node = document.querySelector(`[data-block-id="${id}"]`);
      if (node)
        window.scrollTo({
          top: window.scrollY + node.getBoundingClientRect().top - 92,
          behavior: "smooth",
        });
      pendingFocus.current = null;
    }, 80);
    return () => window.clearTimeout(timer);
  }, [blocks.length, picker]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? blocks.filter((block) =>
          `${block.title} ${block.language} ${block.path}`
            .toLowerCase()
            .includes(term),
        )
      : blocks;
  }, [blocks, search]);
  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 3000);
  };
  const update = (id: string, patch: Partial<Block>) =>
    setBlocks((current) =>
      current.map((block) =>
        block.id === id ? { ...block, ...patch, dirty: true } : block,
      ),
    );
  const rememberFolder = (id: string) => {
    if (!id) return;
    const next = [id, ...recent.filter((item) => item !== id)].slice(0, 5);
    setRecent(next);
    localStorage.setItem("room5-recent-folders", JSON.stringify(next));
  };
  const togglePin = (id: string) => {
    const next = pinned.includes(id)
      ? pinned.filter((item) => item !== id)
      : [...pinned, id];
    setPinned(next);
    localStorage.setItem("room5-pinned-folders", JSON.stringify(next));
  };
  const createFolder = async () => {
    if (!api || !workspaceId || !folderName.trim()) return;
    const result = await api
      .from("room5_folders")
      .insert({
        workspace_id: workspaceId,
        name: folderName.trim(),
        slug: slugify(folderName),
        parent_id: null,
        sort_order: folders.length,
      })
      .select("*")
      .single();
    if (result.error) flash(`สร้าง Folder ไม่ได้: ${result.error.message}`);
    else {
      setFolderName("");
      flash(`สร้าง Folder: ${result.data.name} แล้ว`);
      await onChanged();
    }
  };
  const moveBlock = async (block: Block, targetFolder: string) => {
    if (!targetFolder || block.folderId === targetFolder) {
      setPicker(null);
      return;
    }
    if (!block.fileId || !api) {
      update(block.id, { folderId: targetFolder });
      rememberFolder(targetFolder);
      setPicker(null);
      flash(
        `ย้าย ${block.title} ไปยัง Folder: ${folderLabel(folders, targetFolder)} แล้ว`,
      );
      return;
    }
    const file = files.find((item) => item.id === block.fileId);
    if (!file) return;
    const version = file.version + 1;
    const result = await api
      .from("room5_code_files")
      .update({
        folder_id: targetFolder,
        version,
        updated_at: new Date().toISOString(),
        updated_by: "admin",
      })
      .eq("id", file.id);
    if (result.error) {
      flash(`ย้ายไม่ได้: ${result.error.message}`);
      return;
    }
    const revision = await api
      .from("room5_code_revisions")
      .insert({
        file_id: file.id,
        workspace_id: workspaceId,
        version,
        title: block.title,
        language: block.language,
        content: block.content,
        size_bytes: new Blob([block.content]).size,
        created_by: "admin",
      });
    if (revision.error) {
      flash(`สร้าง Revision ไม่ได้: ${revision.error.message}`);
      return;
    }
    rememberFolder(targetFolder);
    setPicker(null);
    flash(
      `ย้าย ${block.title} ไปยัง Folder: ${folderLabel(folders, targetFolder)} แล้ว`,
    );
    await onChanged();
  };
  const save = async (block: Block, saveAsNew = false) => {
    if (!api || !workspaceId) return;
    const now = new Date().toISOString();
    const version = saveAsNew || !block.fileId ? 1 : block.version + 1;
    const title = block.title.trim() || "Untitled Draft";
    const path = saveAsNew
      ? `drafts/${slugify(title)}-${Date.now()}.${block.language === "javascript" ? "js" : block.language}`
      : block.path || `drafts/${fileNameFor({ ...block, title })}`;
    let fileId = block.fileId;
    let savedPath = path;
    if (!fileId || saveAsNew) {
      const result = await api
        .from("room5_code_files")
        .insert({
          workspace_id: workspaceId,
          folder_id: block.folderId || null,
          title,
          slug: slugify(title),
          path,
          language: block.language,
          kind: block.language === "sql" ? "sql" : "code",
          content: block.content,
          size_bytes: new Blob([block.content]).size,
          updated_by: "admin",
        })
        .select("*")
        .single();
      if (result.error) {
        flash(`บันทึกไม่ได้: ${result.error.message}`);
        return;
      }
      fileId = result.data.id;
      savedPath = result.data.path;
    } else {
      const result = await api
        .from("room5_code_files")
        .update({
          title,
          language: block.language,
          content: block.content,
          folder_id: block.folderId || null,
          version,
          size_bytes: new Blob([block.content]).size,
          updated_at: now,
          updated_by: "admin",
        })
        .eq("id", fileId);
      if (result.error) {
        flash(`บันทึกไม่ได้: ${result.error.message}`);
        return;
      }
    }
    const revision = await api
      .from("room5_code_revisions")
      .insert({
        file_id: fileId,
        workspace_id: workspaceId,
        version,
        title,
        language: block.language,
        content: block.content,
        size_bytes: new Blob([block.content]).size,
        created_by: "admin",
      });
    if (revision.error) {
      flash(`สร้าง Revision ไม่ได้: ${revision.error.message}`);
      return;
    }
    const savedBlock = {
      ...block,
      id: block.id,
      fileId,
      title,
      version,
      path: savedPath,
      fileName: savedPath.split("/").pop() || fileNameFor({ ...block, title }),
      dirty: false,
    };
    setBlocks((current) =>
      current.map((item) => (item.id === block.id ? savedBlock : item)),
    );
    const card = {
      blockId: block.id,
      fileName: savedBlock.fileName,
      folderName: folderLabel(folders, savedBlock.folderId),
      version,
      lines: Math.max(1, block.content.split("\n").length),
      savedAt: now,
    };
    setSaveCards((current) => ({ ...current, [block.id]: card }));
    rememberFolder(savedBlock.folderId);
    setPicker(null);
    flash(
      saveAsNew
        ? "บันทึกเป็นไฟล์ใหม่เข้า Code Vault แล้ว"
        : "บันทึกเข้า Code Vault แล้ว · สร้าง Revision ใหม่แล้ว",
    );
    await onChanged();
    window.setTimeout(
      () =>
        setSaveCards((current) => {
          const next = { ...current };
          delete next[block.id];
          return next;
        }),
      9000,
    );
  };
  const addBlock = () => {
    const block = makeBlock(undefined, blocks.length);
    setBlocks((current) => [...current, block]);
    setExpanded((current) => ({ ...current, [block.id]: true }));
    setPicker(block.id);
    pendingFocus.current = block.id;
    flash("เริ่มเขียนได้เลย · เลือก Folder สำหรับ Block นี้");
  };
  const duplicate = (block: Block) => {
    const copy = {
      ...block,
      id: `scratch-${Date.now()}`,
      fileId: null,
      title: `${block.title} Copy`,
      version: 0,
      dirty: true,
    };
    setBlocks((current) => {
      const index = current.findIndex((item) => item.id === block.id);
      return [
        ...current.slice(0, index + 1),
        copy,
        ...current.slice(index + 1),
      ];
    });
    setExpanded((current) => ({ ...current, [copy.id]: true }));
    pendingFocus.current = copy.id;
  };
  const remove = (id: string) =>
    setBlocks((current) =>
      current.length === 1
        ? [makeBlock(undefined, 0)]
        : current.filter((block) => block.id !== id),
    );
  const moveOrder = (id: string, direction: -1 | 1) =>
    setBlocks((current) => {
      const index = current.findIndex((item) => item.id === id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[next]] = [copy[next], copy[index]];
      return copy;
    });
  const copy = async (block: Block) => {
    await navigator.clipboard?.writeText(block.content);
    flash("คัดลอกโค้ดแล้ว");
  };
  const download = (block: Block) => {
    const url = URL.createObjectURL(
      new Blob([block.content], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = fileNameFor(block);
    link.click();
    URL.revokeObjectURL(url);
  };
  const dropOnFolder = (folderId: string) => {
    if (!draggedBlock) return;
    const block = blocks.find((item) => item.id === draggedBlock);
    if (block) void moveBlock(block, folderId);
    setDraggedBlock(null);
  };
  const dropAssetsOnFolder = async (
    event: React.DragEvent,
    folderId: string,
  ) => {
    event.preventDefault();
    const dropped = Array.from(event.dataTransfer.files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!api || !workspaceId || !dropped.length) return;
    setAssetBusy(true);
    for (const file of dropped) {
      const safe = `${Date.now()}-${slugify(file.name.replace(/\.[^.]+$/, ""))}.${file.name.split(".").pop() || "bin"}`;
      const uploaded = await api.storage
        .from("room5-assets")
        .upload(`${workspaceId}/${folderId}/${safe}`, file, {
          contentType: file.type,
          upsert: false,
        });
      if (uploaded.error) {
        flash(`อัปโหลดภาพไม่ได้: ${uploaded.error.message}`);
        continue;
      }
      const publicUrl = uploaded.data?.publicUrl || "";
      const saved = await api
        .from("room5_assets")
        .insert({
          workspace_id: workspaceId,
          folder_id: folderId,
          title: file.name,
          path: uploaded.data?.path || safe,
          mime_type: file.type,
          size_bytes: file.size,
          public_url: publicUrl,
          created_by: "admin",
        });
      if (saved.error) flash(`บันทึกภาพไม่ได้: ${saved.error.message}`);
      else
        flash(
          `เก็บภาพ ${file.name} เข้า ${folderLabel(folders, folderId)} แล้ว`,
        );
    }
    setAssetBusy(false);
    await onChanged();
  };
  const counts = (id: string) =>
    blocks.filter((block) => block.folderId === id).length +
    assets.filter((asset) => asset.folder_id === id).length;
  const folderNodes = [
    ...folders.filter((folder) => pinned.includes(folder.id)),
    ...folders.filter(
      (folder) => !pinned.includes(folder.id) && recent.includes(folder.id),
    ),
    ...folders.filter(
      (folder) => !pinned.includes(folder.id) && !recent.includes(folder.id),
    ),
  ];
  const activeBlock =
    visible.find((block) => block.id === activeBlockId) ?? visible[0] ?? null;
  return (
    <div
      className="space-y-4"
      style={
        {
          "--app-accent": accent,
          "--code-background": "#050505",
        } as React.CSSProperties
      }
    >
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0d141c] p-3">
        <div className="mr-auto flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-400/10 text-cyan-300">
            <FilePlus2 className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono text-xs font-semibold tracking-[.14em] text-slate-100">
              CODE VAULT · MANUS WORKBENCH
            </p>
            <p className="font-mono text-[10px] text-slate-500">
              ซ้ายเลือกไฟล์ · กลางเขียน · ขวาลากลง Folder หรือโยนภาพ
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setFolderOpen(true)}
          className="border-white/10 text-slate-200 xl:hidden"
        >
          <FolderOpen className="mr-1.5 h-4 w-4" />
          Folders
        </Button>
        <div className="relative">
          <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-slate-500" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาไฟล์…"
            className="h-8 w-40 border-white/10 bg-black/20 pl-7 text-xs text-white"
          />
        </div>
        <Button
          size="sm"
          onClick={addBlock}
          className="bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          เพิ่ม Block
        </Button>
      </div>
      {notice ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100">
          <Check className="h-4 w-4" />
          {notice}
        </div>
      ) : null}
      <div className="grid items-start gap-5 xl:grid-cols-[280px_minmax(0,1fr)_270px]">
        <aside className="order-1 space-y-3 rounded-2xl border border-white/10 bg-[#0d141c] p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] tracking-[.18em] text-cyan-300/70">
                FILES / SAVED BLOCKS
              </p>
              <p className="mt-1 text-xs text-slate-500">
                คลิกการ์ดเพื่อเปิดตรงกลาง
              </p>
            </div>
            <FilePlus2 className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="space-y-2">
            {visible.map((block) => (
              <button
                type="button"
                key={block.id}
                draggable
                onDragStart={() => setDraggedBlock(block.id)}
                onClick={() => {
                  setActiveBlockId(block.id);
                  setExpanded((current) => ({ ...current, [block.id]: true }));
                }}
                className={`group block w-full rounded-xl border p-3 text-left transition ${activeBlock?.id === block.id ? "border-cyan-300/55 bg-cyan-400/10 shadow-[0_0_20px_rgba(34,211,238,.10)]" : "border-white/10 bg-black/15 hover:border-cyan-300/25 hover:bg-cyan-400/[.05]"}`}
              >
                <div className="flex items-start gap-2">
                  <Code2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/70" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-100">
                      {block.title || "Untitled Draft"}
                    </span>
                    <span className="mt-1 flex items-center gap-2 font-mono text-[10px] text-slate-500">
                      <span>{block.language}</span>
                      <span>·</span>
                      <span>
                        {Math.max(1, block.content.split("\n").length)} lines
                      </span>
                    </span>
                  </span>
                  <span
                    className={
                      block.dirty ? "text-amber-300" : "text-emerald-300/70"
                    }
                  >
                    {block.dirty ? "●" : "✓"}
                  </span>
                </div>
                <span className="mt-2 block truncate font-mono text-[10px] text-slate-600">
                  {block.path || "drafts / ยังไม่กำหนดไฟล์"}
                </span>
              </button>
            ))}
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="rounded-xl border border-fuchsia-300/15 bg-fuchsia-400/[.04] p-2"
              >
                <div className="flex items-center gap-2">
                  {asset.public_url ? (
                    <img
                      src={asset.public_url}
                      alt=""
                      className="h-9 w-9 rounded object-cover"
                    />
                  ) : (
                    <span className="grid h-9 w-9 place-items-center rounded bg-fuchsia-400/10 text-fuchsia-300">
                      ▧
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs text-fuchsia-100">
                      {asset.title}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      ภาพใน Folder ·{" "}
                      {folderLabel(folders, asset.folder_id || "")}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            {!visible.length && !assets.length ? (
              <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-600">
                ยังไม่มีไฟล์ · กดเพิ่ม Block เพื่อเริ่ม
              </p>
            ) : null}
          </div>
        </aside>
        <main className="order-2 min-w-0 space-y-4">
          {activeBlock ? (
            <div className="relative">
              <CodeBlock
                block={activeBlock}
                blockNumber={blocks.indexOf(activeBlock) + 1}
                accent={accent}
                autoFocus={pendingFocus.current === activeBlock.id}
                expanded={expanded[activeBlock.id] !== false}
                onToggle={() =>
                  setExpanded((current) => ({
                    ...current,
                    [activeBlock.id]: current[activeBlock.id] === false,
                  }))
                }
                onChange={(content) => update(activeBlock.id, { content })}
                onTitle={(title) => update(activeBlock.id, { title })}
                onLanguage={(language) => update(activeBlock.id, { language })}
                onRemove={() => remove(activeBlock.id)}
                onSave={() => void save(activeBlock)}
                onCopy={() => void copy(activeBlock)}
                onDownload={() => download(activeBlock)}
                onDuplicate={() => duplicate(activeBlock)}
                onMove={() => setPicker(activeBlock.id)}
                onMoveUp={() => moveOrder(activeBlock.id, -1)}
                onMoveDown={() => moveOrder(activeBlock.id, 1)}
              />
              {picker === activeBlock.id ? (
                <div className="absolute right-3 top-14 z-20 w-[min(310px,calc(100vw-2rem))] rounded-xl border border-cyan-300/25 bg-[#111a23] p-3 shadow-2xl shadow-cyan-950/40">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-cyan-100">
                      เลือก Folder สำหรับไฟล์นี้
                    </p>
                    <button type="button" onClick={() => setPicker(null)}>
                      <X className="h-4 w-4 text-slate-500" />
                    </button>
                  </div>
                  <div className="max-h-48 space-y-1 overflow-auto">
                    {folders.map((folder) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => void moveBlock(activeBlock, folder.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-slate-200 hover:bg-cyan-400/10"
                      >
                        <FolderOpen className="h-3.5 w-3.5 text-cyan-300" />
                        {folder.name}
                        <span className="ml-auto text-[10px] text-slate-600">
                          {counts(folder.id)} items
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {saveCards[activeBlock.id] ? (
                <div className="mt-2 rounded-xl border border-emerald-300/25 bg-[#102019] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-emerald-100">
                      <Check className="mr-1 inline h-3.5 w-3.5" />
                      บันทึกแล้ว · {saveCards[activeBlock.id].fileName}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setSaveCards((current) => {
                          const next = { ...current };
                          delete next[activeBlock.id];
                          return next;
                        })
                      }
                    >
                      <X className="h-3.5 w-3.5 text-slate-500" />
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {saveCards[activeBlock.id].folderName} · v
                    {saveCards[activeBlock.id].version} ·{" "}
                    {saveCards[activeBlock.id].lines} lines
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-500">
              เลือกไฟล์จากการ์ดทางซ้าย
            </div>
          )}
          <div className="rounded-2xl border border-dashed border-cyan-300/20 bg-cyan-400/[.03] p-4 text-center">
            <Button
              onClick={addBlock}
              variant="outline"
              className="border-cyan-300/25 text-cyan-100"
            >
              <Plus className="mr-2 h-4 w-4" />
              เพิ่ม Code Block ใหม่
            </Button>
            <p className="mt-2 text-[10px] text-slate-600">
              เขียนได้ทันที · ไม่ต้องเลือกไฟล์ก่อน · Editor พื้นดำ
            </p>
          </div>
        </main>
        <aside
          className={`order-3 sticky top-4 space-y-3 rounded-2xl border border-white/10 bg-[#0d141c] p-3 ${folderOpen ? "max-xl:fixed max-xl:inset-x-3 max-xl:top-20 max-xl:z-40 max-xl:block" : "max-xl:hidden"} xl:block`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] tracking-[.18em] text-cyan-300/70">
                FOLDER TREE / DROP ZONE
              </p>
              <p className="mt-1 text-xs text-slate-500">
                ลากไฟล์ หรือโยนภาพลง Folder
              </p>
            </div>
            <div className="flex items-center gap-2">
              <FolderPlus className="h-4 w-4 text-cyan-300" />
              <button
                type="button"
                onClick={() => setFolderOpen(false)}
                className="text-slate-500 xl:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex gap-1">
            <Input
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              placeholder="สร้าง Folder…"
              className="h-8 border-white/10 bg-black/20 text-xs"
            />
            <Button
              size="sm"
              onClick={() => void createFolder()}
              className="h-8 px-2"
              title="สร้าง Folder"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="space-y-1">
            {folderNodes.map((folder) => (
              <div
                key={folder.id}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  if (event.dataTransfer.files.length)
                    void dropAssetsOnFolder(event, folder.id);
                  else {
                    event.preventDefault();
                    dropOnFolder(folder.id);
                  }
                }}
                className="group rounded-lg border border-transparent px-2 py-2 text-xs text-slate-300 transition hover:border-cyan-300/20 hover:bg-cyan-400/10"
              >
                <div className="flex items-center gap-2">
                  <Folder className="h-3.5 w-3.5 shrink-0 text-cyan-300/70" />
                  <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                  <span className="font-mono text-[10px] text-slate-600">
                    {counts(folder.id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => togglePin(folder.id)}
                    className="opacity-0 transition group-hover:opacity-100"
                    title="Pin"
                  >
                    <Pin
                      className={`h-3 w-3 ${pinned.includes(folder.id) ? "fill-cyan-300 text-cyan-300" : "text-slate-500"}`}
                    />
                  </button>
                </div>
                <p className="mt-1 pl-6 text-[10px] text-slate-600">
                  วางภาพที่นี่ {assetBusy ? "· กำลังบันทึก…" : ""}
                </p>
              </div>
            ))}
            {!folderNodes.length ? (
              <p className="rounded-lg border border-dashed border-white/10 p-3 text-center text-[11px] text-slate-600">
                ยังไม่มี Folder
              </p>
            ) : null}
          </div>
          <div className="border-t border-white/10 pt-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-600">
              Recent Folders
            </p>
            {recent.slice(0, 3).map((id) => (
              <p key={id} className="mt-1 truncate text-[11px] text-slate-500">
                {folderLabel(folders, id)}
              </p>
            ))}
          </div>
          <div className="border-t border-white/10 pt-3 text-[11px] leading-5 text-slate-500">
            {blocks.filter((block) => block.dirty).length ? (
              <span className="text-amber-300">
                มีการแก้ไขที่ยังไม่ได้บันทึก
              </span>
            ) : (
              <span className="text-emerald-300/70">
                ทุก Block ถูกบันทึกแล้ว
              </span>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
