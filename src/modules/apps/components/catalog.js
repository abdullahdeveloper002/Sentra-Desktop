// The apps shown on the Apps page and in the search box.

import {
  FileText, Calculator, FolderOpen, Terminal, Activity, Settings, Palette, Scissors,
  Globe, Compass, Code, FileType, Table, Camera, Clock, Wrench,
} from "lucide-react";

export const CATEGORIES = ["Work", "Internet", "Tools", "Windows"];

export const APPS = [
  { id: "notepad", label: "Notepad", hint: "Quick notes", Icon: FileText, category: "Work" },
  { id: "word", label: "Word", hint: "If installed", Icon: FileType, category: "Work" },
  { id: "excel", label: "Excel", hint: "If installed", Icon: Table, category: "Work" },
  { id: "vscode", label: "VS Code", hint: "Write code", Icon: Code, category: "Work" },
  { id: "chrome", label: "Chrome", hint: "Web browser", Icon: Globe, category: "Internet" },
  { id: "edge", label: "Edge", hint: "Web browser", Icon: Compass, category: "Internet" },
  { id: "calculator", label: "Calculator", hint: "Do maths", Icon: Calculator, category: "Tools" },
  { id: "paint", label: "Paint", hint: "Draw", Icon: Palette, category: "Tools" },
  { id: "snipping", label: "Snipping Tool", hint: "Screen clips", Icon: Scissors, category: "Tools" },
  { id: "camera", label: "Camera", hint: "Take a photo", Icon: Camera, category: "Tools" },
  { id: "clock", label: "Clock", hint: "Alarms", Icon: Clock, category: "Tools" },
  { id: "explorer", label: "Files", hint: "File Explorer", Icon: FolderOpen, category: "Windows" },
  { id: "settings", label: "Settings", hint: "Windows settings", Icon: Settings, category: "Windows" },
  { id: "taskmanager", label: "Task Manager", hint: "See what is running", Icon: Activity, category: "Windows" },
  { id: "terminal", label: "Terminal", hint: "Command line", Icon: Terminal, category: "Windows" },
  { id: "controlpanel", label: "Control Panel", hint: "Classic settings", Icon: Wrench, category: "Windows" },
];
