'use client';

import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Copy,
  Check,
  Download,
  Printer,
  Edit2,
  Save,
  X,
  ChevronRight,
  FileText,
  User,
  Palette,
  MapPin,
  Zap,
  Award,
  MessageSquare,
  Image,
  Sparkles,
} from 'lucide-react';

interface CharacterBibleViewerProps {
  bible: string;
  characterName: string;
  onEdit?: (bible: string) => void;
  readOnly?: boolean;
}

interface TableOfContentsItem {
  id: string;
  title: string;
  level: number;
}

export function CharacterBibleViewer({
  bible,
  characterName,
  onEdit,
  readOnly = false,
}: CharacterBibleViewerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedBible, setEditedBible] = useState(bible);
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Parse table of contents from bible
  const parseTableOfContents = (content: string): TableOfContentsItem[] => {
    const items: TableOfContentsItem[] = [];
    const lines = content.split('\n');

    lines.forEach((line) => {
      if (line.startsWith('# ')) {
        items.push({
          id: line.slice(2).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
          title: line.slice(2).trim(),
          level: 1,
        });
      } else if (line.startsWith('## ')) {
        items.push({
          id: line.slice(3).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
          title: line.slice(3).trim(),
          level: 2,
        });
      } else if (line.startsWith('### ')) {
        items.push({
          id: line.slice(4).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
          title: line.slice(4).trim(),
          level: 3,
        });
      }
    });

    return items;
  };

  const tableOfContents = parseTableOfContents(bible);

  const getSectionIcon = (title: string) => {
    const titleLower = title.toLowerCase();
    if (titleLower.includes('concept')) return <Sparkles className="h-4 w-4" />;
    if (titleLower.includes('demographic')) return <User className="h-4 w-4" />;
    if (titleLower.includes('appearance') || titleLower.includes('physical'))
      return <User className="h-4 w-4" />;
    if (titleLower.includes('style')) return <Palette className="h-4 w-4" />;
    if (titleLower.includes('setting')) return <MapPin className="h-4 w-4" />;
    if (titleLower.includes('energy') || titleLower.includes('presence'))
      return <Zap className="h-4 w-4" />;
    if (titleLower.includes('authority')) return <Award className="h-4 w-4" />;
    if (titleLower.includes('voice')) return <MessageSquare className="h-4 w-4" />;
    if (titleLower.includes('prompt') || titleLower.includes('image'))
      return <Image className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(bible);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([bible], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${characterName.toLowerCase().replace(/\s+/g, '-')}-character-bible.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSave = () => {
    if (onEdit) {
      onEdit(editedBible);
    }
    setIsEditing(false);
  };

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Render markdown content with proper formatting
  const renderMarkdown = (content: string) => {
    const lines = content.split('\n');
    const elements: React.ReactElement[] = [];
    let currentList: string[] = [];
    let listKey = 0;

    const flushList = () => {
      if (currentList.length > 0) {
        elements.push(
          <ul key={`list-${listKey++}`} className="list-disc list-inside space-y-1 mb-4">
            {currentList.map((item, i) => (
              <li key={i} className="text-sm text-[#6B6B6B]">
                {item.replace(/^[-*]\s+/, '')}
              </li>
            ))}
          </ul>
        );
        currentList = [];
      }
    };

    lines.forEach((line, index) => {
      // Handle headers
      if (line.startsWith('# ')) {
        flushList();
        const id = line.slice(2).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
        elements.push(
          <h1
            key={index}
            id={id}
            className="text-2xl font-bold text-[#1A1A1A] mb-4 mt-6 first:mt-0 scroll-mt-4"
          >
            {line.slice(2)}
          </h1>
        );
      } else if (line.startsWith('## ')) {
        flushList();
        const id = line.slice(3).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
        elements.push(
          <h2
            key={index}
            id={id}
            className="text-xl font-semibold text-[#1A1A1A] mb-3 mt-6 scroll-mt-4 flex items-center gap-2"
          >
            <span className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700">
              {getSectionIcon(line.slice(3))}
            </span>
            {line.slice(3)}
          </h2>
        );
      } else if (line.startsWith('### ')) {
        flushList();
        const id = line.slice(4).toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
        elements.push(
          <h3
            key={index}
            id={id}
            className="text-lg font-medium text-[#1A1A1A] mb-2 mt-4 scroll-mt-4"
          >
            {line.slice(4)}
          </h3>
        );
      }
      // Handle list items
      else if (line.match(/^[-*]\s+/)) {
        currentList.push(line);
      }
      // Handle bold text with label (e.g., **Label:** content)
      else if (line.match(/^\*\*[^*]+\*\*:/)) {
        flushList();
        const match = line.match(/^\*\*([^*]+)\*\*:\s*(.*)$/);
        if (match) {
          elements.push(
            <div key={index} className="flex gap-2 mb-2">
              <span className="font-medium text-[#1A1A1A]">{match[1]}:</span>
              <span className="text-[#6B6B6B]">{match[2]}</span>
            </div>
          );
        }
      }
      // Handle code blocks
      else if (line.startsWith('```')) {
        flushList();
        // Skip for now, could implement proper code block handling
      }
      // Handle blockquotes
      else if (line.startsWith('>')) {
        flushList();
        elements.push(
          <blockquote
            key={index}
            className="border-l-4 border-gray-300 pl-4 italic text-[#6B6B6B] my-4"
          >
            {line.slice(1).trim()}
          </blockquote>
        );
      }
      // Handle empty lines
      else if (line.trim() === '') {
        flushList();
      }
      // Handle regular paragraphs
      else {
        flushList();
        elements.push(
          <p key={index} className="text-sm text-[#6B6B6B] mb-3">
            {line}
          </p>
        );
      }
    });

    flushList();
    return elements;
  };

  if (!bible) {
    return (
      <div className="bg-white rounded-2xl border border-[#EBEBEB] p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#F8F8F7] flex items-center justify-center mx-auto mb-4">
          <BookOpen className="h-8 w-8 text-[#ABABAB]" />
        </div>
        <h3 className="text-lg font-semibold text-[#1A1A1A] mb-2">No Character Bible</h3>
        <p className="text-sm text-[#6B6B6B]">
          Generate a character bible to see it here.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden print:border-0 print:shadow-none">
      {/* Header */}
      <div className="p-6 border-b border-[#EBEBEB] print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-gray-700" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#1A1A1A]">Character Bible</h2>
              <p className="text-sm text-[#6B6B6B]">{characterName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="p-2.5 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
              title="Copy to clipboard"
            >
              {copied ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5" />}
            </button>
            <button
              onClick={handleDownload}
              className="p-2.5 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
              title="Download as Markdown"
            >
              <Download className="h-5 w-5" />
            </button>
            <button
              onClick={handlePrint}
              className="p-2.5 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
              title="Print"
            >
              <Printer className="h-5 w-5" />
            </button>
            {!readOnly && (
              <>
                {isEditing ? (
                  <>
                    <button
                      onClick={() => {
                        setIsEditing(false);
                        setEditedBible(bible);
                      }}
                      className="p-2.5 text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F8F8F7] rounded-xl transition-all"
                      title="Cancel"
                    >
                      <X className="h-5 w-5" />
                    </button>
                    <button
                      onClick={handleSave}
                      className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
                    >
                      <Save className="h-4 w-4" />
                      Save Changes
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="px-4 py-2.5 bg-[#1A1A1A] hover:bg-[#333] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
                  >
                    <Edit2 className="h-4 w-4" />
                    Edit
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex">
        {/* Table of Contents Sidebar */}
        {!isEditing && tableOfContents.length > 0 && (
          <div className="w-64 border-r border-[#EBEBEB] p-4 bg-[#FAFAFA] print:hidden">
            <h3 className="text-xs font-semibold text-[#ABABAB] uppercase tracking-wider mb-3">
              Contents
            </h3>
            <nav className="space-y-1">
              {tableOfContents
                .filter((item) => item.level <= 2)
                .map((item) => (
                  <button
                    key={item.id}
                    onClick={() => scrollToSection(item.id)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm rounded-lg transition-all ${
                      activeSection === item.id
                        ? 'bg-gray-100 text-gray-800'
                        : 'text-[#6B6B6B] hover:text-[#1A1A1A] hover:bg-[#F0F0EF]'
                    } ${item.level === 1 ? 'font-medium' : 'pl-6'}`}
                  >
                    {item.level === 2 && (
                      <ChevronRight className="h-3 w-3 text-[#ABABAB] flex-shrink-0" />
                    )}
                    <span className="truncate">{item.title}</span>
                  </button>
                ))}
            </nav>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 p-6 overflow-auto max-h-[600px] print:max-h-none print:overflow-visible">
          {isEditing ? (
            <textarea
              value={editedBible}
              onChange={(e) => setEditedBible(e.target.value)}
              className="w-full h-[500px] px-4 py-3 bg-[#F8F8F7] border border-[#EBEBEB] rounded-xl text-[#1A1A1A] text-sm font-mono placeholder:text-[#ABABAB] focus:outline-none focus:border-[#1A1A1A] transition-all resize-none"
            />
          ) : (
            <div ref={contentRef} className="prose prose-sm max-w-none">
              {renderMarkdown(bible)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
