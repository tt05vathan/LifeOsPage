"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { academyApi, DailyLesson, LessonNote } from "../../../services/api";
import ReactMarkdown from "react-markdown";
import { 
  ArrowLeft, 
  Clock, 
  Award, 
  Check, 
  Copy, 
  Save, 
  Notebook, 
  ChevronRight,
  Sparkles,
  HelpCircle,
  HelpCircle as QuizIcon,
  Maximize2,
  Minimize2,
  X
} from "lucide-react";
import { PageLoading, toast, getErrorMessage } from "../../../components/ui/feedback";

function highlightCode(codeText: string, language: string) {
  let escaped = codeText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const tokenRegex = /(\/\/.*|\/\*[\s\S]*?\*\/|#.*)|(["'`])(?:\\.|[^\\])*?\2|\b(?:const|let|var|function|return|class|def|import|from|export|default|if|else|for|while|try|catch|async|await|yield|with|as|in|is|not|and|or|lambda|None|True|False|null|undefined|void|public|private|protected|static|extends|implements|interface|type|enum|struct|union|package|using|namespace)\b|\b(?:console|print|self|this|int|str|float|bool|list|dict|set|tuple|object|any|string|number|boolean)\b|\b(?:\d+(?:\.\d+)?)\b/g;

  return escaped.replace(tokenRegex, (match) => {
    if (match.startsWith("//") || match.startsWith("/*") || match.startsWith("#")) {
      return `<span class="text-emerald-500 font-medium">${match}</span>`;
    }
    if (match.startsWith('"') || match.startsWith("'") || match.startsWith("`")) {
      return `<span class="text-amber-400 font-semibold">${match}</span>`;
    }
    const keywords = ["const","let","var","function","return","class","def","import","from","export","default","if","else","for","while","try","catch","async","await","yield","with","as","in","is","not","and","or","lambda","None","True","False","null","undefined","void","public","private","protected","static","extends","implements","interface","type","enum","struct","union","package","using","namespace"];
    if (keywords.includes(match)) {
      return `<span class="text-rose-400 font-bold">${match}</span>`;
    }
    const builtins = ["console","print","self","this","int","str","float","bool","list","dict","set","tuple","object","any","string","number","boolean"];
    if (builtins.includes(match)) {
      return `<span class="text-violet-400 font-bold">${match}</span>`;
    }
    if (/^\d+(\.\d+)?$/.test(match)) {
      return `<span class="text-cyan-400">${match}</span>`;
    }
    return match;
  });
}

function stripQuizFromMarkdown(content: string): string {
  const quizIndex = content.search(/##\s+8\.\s+(Topic\s+)?Quiz/i);
  if (quizIndex === -1) return content;

  const nextSectionIndex = content.search(/##\s+9\.\s+/);
  
  if (nextSectionIndex !== -1 && nextSectionIndex > quizIndex) {
    return content.slice(0, quizIndex) + "\n" + content.slice(nextSectionIndex);
  }
  return content.slice(0, quizIndex);
}

interface QuizQuestion {
  number: number;
  question: string;
  options: { key: string; text: string }[];
  correctAnswer: string;
  explanation: string;
}

let mermaidIdCounter = 0;

function MermaidDiagram({ code }: { code: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const uniqueId = `mermaid-diagram-${++mermaidIdCounter}`;

    const renderChart = async () => {
      try {
        const m = (window as any).mermaid;
        if (!m) {
          setTimeout(renderChart, 100);
          return;
        }

        m.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "loose",
        });

        const { svg: svgText } = await m.render(uniqueId, code);
        if (isMounted) {
          setSvg(svgText);
          setError(null);
        }
      } catch (err: any) {
        console.error("Mermaid rendering failed:", err);
        if (isMounted) {
          setError("Failed to render diagram. Please check Mermaid syntax.");
        }
        const badEl = document.getElementById(uniqueId);
        if (badEl) {
          badEl.remove();
        }
      }
    };

    renderChart();

    return () => {
      isMounted = false;
    };
  }, [code]);

  if (error) {
    return (
      <div className="my-6 p-4 bg-rose-950/20 border border-rose-900/30 text-rose-450 rounded-xl font-mono text-[11px] leading-relaxed">
        <p className="font-bold mb-1">Mermaid Syntax Error:</p>
        <pre className="whitespace-pre-wrap">{code}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="my-6 p-6 bg-slate-950/50 border border-slate-850 rounded-xl flex justify-center items-center">
        <div className="animate-pulse text-xs text-slate-500 font-bold uppercase tracking-wider">
          Generating diagram flow...
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className="mermaid-svg-container my-6 bg-slate-950/50 p-6 border border-slate-850 rounded-xl flex justify-center overflow-x-auto shadow-inner"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export default function LessonPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lessonId = searchParams.get("id") || "";
  const [lesson, setLesson] = useState<DailyLesson | null>(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [error, setError] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [completeLoading, setCompleteLoading] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Quiz state
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);

  // Timer & progress tracking
  const [secondsSpent, setSecondsSpent] = useState(0);
  const secondsSpentRef = useRef(0);

  // Load script for mermaid diagrams and handle fullscreen class
  useEffect(() => {
    setMounted(true);
    return () => {
      document.body.classList.remove("notes-fullscreen");
    };
  }, []);

  useEffect(() => {
    if (isFullScreen) {
      document.body.classList.add("notes-fullscreen");
    } else {
      document.body.classList.remove("notes-fullscreen");
    }
  }, [isFullScreen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullScreen) {
        setIsFullScreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullScreen]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const scriptId = "mermaid-script";
      let script = document.getElementById(scriptId) as HTMLScriptElement;
      
      if (!script) {
        script = document.createElement("script");
        script.id = scriptId;
        script.src = "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js";
        script.async = true;
        script.onload = () => {
          try {
            (window as any).mermaid.initialize({
              startOnLoad: false,
              theme: "dark",
              securityLevel: "loose"
            });
          } catch (e) {
            console.error("Failed to initialize mermaid", e);
          }
        };
        document.body.appendChild(script);
      }
    }
  }, []);

  // Load lesson & notes
  useEffect(() => {
    if (!lessonId) return;

    async function loadData() {
      try {
        const data = await academyApi.getLesson(lessonId);
        setLesson(data);
        setSecondsSpent(data.time_spent);
        secondsSpentRef.current = data.time_spent;

        // Parse quiz questions
        const parsedQuiz = parseMarkdownQuiz(data.markdown_content);
        setQuizQuestions(parsedQuiz);

        // Load existing notes
        const notesRec = await academyApi.getNotes(lessonId);
        if (notesRec) {
          setNotes(notesRec.content);
        }
      } catch (err) {
        setError("Failed to load lesson data.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [lessonId]);

  // Active Timer Interval
  useEffect(() => {
    if (!lessonId || loading) return;

    const timer = setInterval(() => {
      setSecondsSpent((prev) => {
        const nextVal = prev + 1;
        secondsSpentRef.current = nextVal;
        return nextVal;
      });
    }, 1000);

    // Periodically save progress to the backend (every 30s)
    const autosaveInterval = setInterval(() => {
      academyApi.updateProgress(lessonId, 30).catch(console.error);
    }, 30000);

    return () => {
      clearInterval(timer);
      clearInterval(autosaveInterval);
      // Flush final progress on unmount
      const finalSecs = secondsSpentRef.current;
      const initialSecs = lesson?.time_spent || 0;
      const difference = finalSecs - initialSecs;
      if (difference > 0) {
        // Send a beacon or quick request
        academyApi.updateProgress(lessonId, difference).catch(console.error);
      }
    };
  }, [lessonId, loading, lesson]);

  // Helper parser for multiple choice quizzes in Markdown
  function parseMarkdownQuiz(content: string): QuizQuestion[] {
    const lines = content.split("\n");
    const questions: QuizQuestion[] = [];
    let currentQuestion: Partial<QuizQuestion> | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Detect Question start
      // Matches "Question X:" or "**Question X:**" or "Question 1"
      const questionMatch = /Question\s+(\d+)\s*[:\-\*]*/i.exec(line);
      if (questionMatch) {
        if (currentQuestion && currentQuestion.number) {
          questions.push(currentQuestion as QuizQuestion);
        }
        
        let qText = line.replace(/Question\s+\d+\s*[:\-\*]*/i, "").replace(/\*\*/g, "").trim();
        // If question text is empty, check next line
        if (!qText && i + 1 < lines.length) {
          qText = lines[i + 1].trim();
          i++;
        }

        currentQuestion = {
          number: parseInt(questionMatch[1]),
          question: qText || "Multiple Choice Question",
          options: [],
          correctAnswer: "A",
          explanation: ""
        };
        continue;
      }

      if (!currentQuestion) continue;

      // Detect Option
      // Matches "- A)" or "- B) " or "A) " or "A. "
      const optionMatch = /^[-*]?\s*\**([A-D])\s*[-).:]\s*(.*?)$/i.exec(line);
      if (optionMatch) {
        currentQuestion.options?.push({
          key: optionMatch[1].toUpperCase(),
          text: optionMatch[2].replace(/\*\*/g, "").trim()
        });
        continue;
      }

      // Detect Answer key
      // Matches "Answer: A" or "*Answer:* B"
      const answerMatch = /Answer\s*[:\-\*]*\s*([A-D])/i.exec(line);
      if (answerMatch) {
        currentQuestion.correctAnswer = answerMatch[1].toUpperCase();
        continue;
      }

      // Detect Explanation
      const explanationMatch = /Explanation\s*[:\-\*]*\s*(.*?)$/i.exec(line);
      if (explanationMatch) {
        currentQuestion.explanation = explanationMatch[1].replace(/\*\*/g, "").trim();
        // Read lines after explanation
        let explanationText = currentQuestion.explanation;
        while (i + 1 < lines.length && !lines[i + 1].toLowerCase().includes("question") && !lines[i + 1].startsWith("#")) {
          explanationText += "\n" + lines[i + 1].trim();
          i++;
        }
        currentQuestion.explanation = explanationText.trim();
        continue;
      }

      // Capture question description details / code blocks
      if (currentQuestion && currentQuestion.options && currentQuestion.options.length === 0) {
        currentQuestion.question += "\n" + lines[i];
        continue;
      }
    }

    if (currentQuestion && currentQuestion.number) {
      questions.push(currentQuestion as QuizQuestion);
    }

    return questions;
  }

  // Quiz submission
  const handleAnswerSelect = (qNum: number, optionKey: string) => {
    if (quizSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [qNum]: optionKey
    }));
  };

  const handleSubmitQuiz = () => {
    if (quizQuestions.length === 0) return;
    
    let correct = 0;
    quizQuestions.forEach((q) => {
      if (selectedAnswers[q.number] === q.correctAnswer) {
        correct++;
      }
    });

    const calculatedScore = Math.round((correct / quizQuestions.length) * 100);
    setScore(calculatedScore);
    setQuizSubmitted(true);
  };

  // Regenerate Lesson Content
  const handleRegenerate = async () => {
    if (!lesson) return;
    setRegLoading(true);
    setError("");
    toast.info("Regenerating lesson content with Gemini AI...");
    try {
      const updated = await academyApi.regenerateLesson(lesson.id);
      setLesson(updated);
      const parsedQuiz = parseMarkdownQuiz(updated.markdown_content);
      setQuizQuestions(parsedQuiz);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setScore(null);
      toast.success("Lesson regenerated successfully");
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to regenerate lesson. Please check your GEMINI_API_KEY.");
      setError(msg);
      toast.error(msg);
    } finally {
      setRegLoading(false);
    }
  };

  // Mark lesson as complete
  const handleCompleteLesson = async () => {
    if (!lesson) return;
    if (completeLoading) return;

    setCompleteLoading(true);

    try {
      const finalScore = score !== null ? score : 0;
      await academyApi.completeLesson(lesson.id, finalScore, secondsSpent);
      toast.success("Lesson completed! Excellent work! 🎉");
      router.push("/academy");
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to mark lesson as completed.");
      setError(msg);
      toast.error(msg);
    } finally {
      setCompleteLoading(false);
    }
  };

  // Save Notes
  const handleSaveNotes = async () => {
    if (!lesson) return;
    setSaveLoading(true);
    setNotesSaved(false);
    try {
      await academyApi.saveNotes(lesson.id, notes);
      setNotesSaved(true);
      toast.success("Notes saved to your knowledge vault");
      setTimeout(() => setNotesSaved(false), 3000);
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to save your notes to the Knowledge Vault.");
      setError(msg);
      toast.error(msg);
    } finally {
      setSaveLoading(false);
    }
  };

  const copyCodeToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.info("Code snippet copied to clipboard");
  };

  const renderCodeBlock = {
    code({ node, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "");
      const isMermaid = match && match[1] === "mermaid";
      const codeText = String(children).replace(/\n$/, "");

      if (isMermaid) {
        return <MermaidDiagram code={codeText} />;
      }

      if (match) {
        const lang = match[1];
        const highlightedHtml = highlightCode(codeText, lang);
        return (
          <div className="relative my-4 group/code">
            <button 
              onClick={() => copyCodeToClipboard(codeText)}
              className="absolute right-2.5 top-2.5 p-1 bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-md transition-all opacity-0 group-hover/code:opacity-100 cursor-pointer z-10"
              title="Copy Code"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <pre className="!bg-[#05060f]/90 !border !border-slate-850/80 p-5 rounded-xl overflow-x-auto text-[13px] md:text-[14px] font-mono leading-relaxed text-slate-200">
              <code 
                className={className} 
                dangerouslySetInnerHTML={{ __html: highlightedHtml }}
              />
            </pre>
          </div>
        );
      }

      return (
        <code className="bg-slate-950/60 border border-slate-850/80 text-violet-400 px-1.5 py-0.5 rounded-md font-mono text-[12px]" {...props}>
          {children}
        </code>
      );
    }
  };

  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hrs > 0 ? hrs + "h " : ""}${mins}m ${secs}s`;
  };

  if (loading) {
    return <PageLoading message="Loading interactive lesson material..." />;
  }

  if (!lesson) {
    return (
      <div className="bg-rose-950/10 border border-rose-900/30 text-rose-450 p-4 rounded-xl text-xs font-semibold max-w-xl mx-auto flex items-center gap-2">
        <span>Lesson not found.</span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-auto lg:h-[calc(100vh-8rem)]">
      
      {/* Left Column: Lesson Material (3/4 Width) */}
      <div className="lg:col-span-3 glass-panel border border-slate-850 rounded-2xl flex flex-col overflow-hidden max-h-full">
        {/* Header toolbar */}
        <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link 
              href="/academy"
              className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-violet-500/30 text-slate-400 hover:text-violet-450 rounded-xl transition-all shadow-inner shrink-0"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            </Link>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-slate-200 truncate">{lesson.title}</h2>
              <div className="flex items-center gap-2 mt-0.5 text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                <Clock className="h-3 w-3 text-slate-600" />
                <span>Timer: {formatTime(secondsSpent)}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2 shrink-0 items-center">
            <button
              onClick={() => setIsFullScreen(true)}
              className="p-2 bg-slate-950 border border-slate-800/80 hover:border-violet-500/25 hover:text-violet-400 text-slate-500 rounded-xl transition-all"
              title="Enter Fullscreen Reading Mode"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              onClick={handleCompleteLesson}
              disabled={completeLoading}
              className="px-4 py-2 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all shadow-md active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {completeLoading ? (
                <span className="inline-flex items-center gap-2">
                  <div className="animate-spin rounded-full h-3 w-3 border border-slate-900 border-t-violet-250" />
                  Completing...
                </span>
              ) : (
                "Mark Lesson Completed"
              )}
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 obsidian-preview max-w-none text-slate-300 text-xs md:text-sm leading-relaxed custom-scrollbar bg-[#090b16]/10">
          
          {(lesson.markdown_content.includes("API Key Missing") || 
            lesson.markdown_content.includes("Generation Failed") ||
            lesson.markdown_content.includes("Connection Error")) && (
            <div className="bg-rose-500/10 border border-rose-500/25 p-5 rounded-2xl space-y-4 mb-8">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                <h3 className="text-xs font-bold text-rose-400 uppercase tracking-wider">Lesson Generation Failed</h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                This lesson was generated and saved before your Gemini API key was added to your `.env` configuration file.
                Now that you have configured your key, click below to regenerate the full lesson content.
              </p>
              <button
                onClick={handleRegenerate}
                disabled={regLoading}
                className="px-4 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:bg-rose-800 disabled:opacity-50 text-[#05060f] font-extrabold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-[0.98] cursor-pointer"
              >
                {regLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-3 w-3 border border-slate-900 border-t-rose-250"></div>
                    <span>Regenerating Lesson (takes ~15s)...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Regenerate Lesson Content</span>
                  </>
                )}
              </button>
            </div>
          )}

          <ReactMarkdown components={renderCodeBlock}>
            {stripQuizFromMarkdown(lesson.markdown_content)}
          </ReactMarkdown>

          {/* Interactive Quiz Renderer */}
          {quizQuestions.length > 0 && (
            <div className="mt-12 pt-8 border-t border-slate-800/80 space-y-6">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <QuizIcon className="h-5 w-5 text-violet-400" />
                <span>Interactive Concept Quiz</span>
              </h2>

              <div className="space-y-6">
                {quizQuestions.map((q) => {
                  const selected = selectedAnswers[q.number];
                  const isCorrect = selected === q.correctAnswer;

                  return (
                    <div key={q.number} className="bg-slate-950/30 border border-slate-850 p-5 rounded-2xl space-y-4">
                      <div className="font-bold text-xs text-slate-200 obsidian-preview select-text space-y-2">
                        <span className="text-violet-400 block font-extrabold uppercase tracking-wider text-[10px] mb-1">Question {q.number}:</span>
                        <ReactMarkdown components={renderCodeBlock}>
                          {q.question}
                        </ReactMarkdown>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt) => {
                          const isOptionSelected = selected === opt.key;
                          const showCorrect = quizSubmitted && opt.key === q.correctAnswer;
                          const showWrong = quizSubmitted && isOptionSelected && !isCorrect;

                          return (
                            <button
                              key={opt.key}
                              onClick={() => handleAnswerSelect(q.number, opt.key)}
                              className={`w-full text-left p-3.5 rounded-xl border text-[11px] transition-all flex items-center gap-3 ${
                                showCorrect
                                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-bold"
                                  : showWrong
                                    ? "bg-rose-500/10 border-rose-500/30 text-rose-450 font-bold"
                                    : isOptionSelected
                                      ? "bg-violet-500/10 border-violet-500/30 text-violet-400 font-bold"
                                      : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-900/40 hover:text-slate-200"
                              }`}
                              disabled={quizSubmitted}
                            >
                              <div className={`h-4.5 w-4.5 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${
                                showCorrect
                                  ? "border-emerald-500 bg-emerald-500 text-[#05060f] font-bold"
                                  : showWrong
                                    ? "border-rose-500 bg-rose-500 text-slate-100 font-bold"
                                    : isOptionSelected
                                      ? "border-violet-500 bg-violet-500 text-[#05060f] font-bold"
                                      : "border-slate-700 text-slate-500"
                              }`}>
                                {opt.key}
                              </div>
                              <span>{opt.text}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Question Answer Feedback */}
                      {quizSubmitted && (
                        <div className={`p-4 rounded-xl text-[11px] leading-relaxed border ${
                          isCorrect 
                            ? "bg-emerald-500/5 border-emerald-500/10 text-slate-350"
                            : "bg-rose-500/5 border-rose-500/10 text-slate-350"
                        }`}>
                          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] mb-1.5">
                            {isCorrect ? (
                              <span className="text-emerald-400">✔ Correct Answer</span>
                            ) : (
                              <span className="text-rose-400">✘ Incorrect Answer (Correct is {q.correctAnswer})</span>
                            )}
                          </div>
                          <div className="space-y-1">
                            <strong className="text-slate-250 block font-bold uppercase tracking-wider text-[10px]">Explanation:</strong>
                            <div className="text-slate-350 select-text">
                              <ReactMarkdown components={renderCodeBlock}>
                                {q.explanation}
                              </ReactMarkdown>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!quizSubmitted ? (
                <button
                  onClick={handleSubmitQuiz}
                  className="px-5 py-3 bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-violet-500/10 w-full sm:w-auto"
                >
                  Submit Quiz Answers
                </button>
              ) : (
                <div className="bg-slate-950/40 border border-slate-850 p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Quiz Results</span>
                    <p className="text-xl font-extrabold text-slate-200">
                      Score: <span className={score !== null && score >= 80 ? "text-emerald-450" : "text-violet-400"}>{score}%</span>
                    </p>
                  </div>
                  <button
                    onClick={handleCompleteLesson}
                    disabled={completeLoading}
                    className="px-5 py-3 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-widest transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {completeLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <div className="animate-spin rounded-full h-3 w-3 border border-slate-900 border-t-violet-250" />
                        Completing...
                      </span>
                    ) : (
                      "Complete & Back to Academy"
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Right Column: Note Pad & References (1/4 Width) */}
      <div className="glass-panel border border-slate-850 rounded-2xl flex flex-col overflow-hidden max-h-[350px] lg:max-h-full">
        <div className="p-4 border-b border-slate-800/60 bg-slate-950/20 flex justify-between items-center shrink-0">
          <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <Notebook className="h-4 w-4 text-violet-400" />
            <span>Learning Notes</span>
          </h3>
          <button
            onClick={handleSaveNotes}
            disabled={saveLoading}
            className="p-1.5 bg-slate-900 border border-slate-850 hover:border-violet-500/20 text-slate-400 hover:text-violet-455 rounded-lg transition-all active:scale-[0.98] disabled:opacity-50"
            title="Save notes to Knowledge Vault"
          >
            {notesSaved ? <Check className="h-4 w-4 text-emerald-400" /> : <Save className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex-1 p-4 bg-slate-950/10 flex flex-col gap-4">
          <textarea
            placeholder="Type your notes here... (e.g. Closures preserve lexical scope. They will be saved to your general Knowledge Vault under 'Academy Notes' category.)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full flex-1 bg-slate-950/30 border border-slate-850 rounded-xl p-3.5 text-xs text-slate-350 leading-relaxed placeholder-slate-650 focus:outline-none focus:border-violet-500/30 resize-none font-medium custom-scrollbar"
          />

          {notesSaved && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-450 text-[9px] font-bold uppercase tracking-wider p-2 rounded-lg text-center animate-fade-in">
              Notes saved successfully!
            </div>
          )}
        </div>
      </div>

      {isFullScreen && mounted && createPortal(
        <div className="fixed inset-0 z-[999] bg-[#05060f] h-screen w-screen overflow-y-auto custom-scrollbar">
          <div className="max-w-4xl mx-auto w-full px-6 md:px-0 py-16 md:py-24 space-y-8 animate-fade-in-up">
            
            {/* Minimal close control */}
            <button
              onClick={() => setIsFullScreen(false)}
              type="button"
              className="fixed top-6 right-6 p-2.5 bg-slate-950/80 border border-slate-800 hover:border-violet-500/35 text-slate-400 hover:text-slate-100 rounded-xl transition-all active:scale-95 z-[1000] backdrop-blur-md cursor-pointer"
              title="Exit Reading Mode (Esc)"
            >
              <Minimize2 className="h-4.5 w-4.5" />
            </button>

            {/* Document Header */}
            <div className="border-b border-slate-800/80 pb-6 mb-6">
              <span className="text-[10px] bg-violet-500/10 border border-violet-500/20 text-violet-400 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                {lesson.topic_id ? "Daily Lesson" : "Weekly Revision"}
              </span>
              <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight mt-3">{lesson.title}</h1>
              <div className="flex items-center gap-4 mt-2 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Timer: {formatTime(secondsSpent)}</span>
                </span>
              </div>
            </div>

            {/* Content View */}
            <div className="obsidian-preview max-w-none text-slate-300 text-sm md:text-base leading-relaxed">
              <ReactMarkdown components={renderCodeBlock}>
                {stripQuizFromMarkdown(lesson.markdown_content)}
              </ReactMarkdown>

              {/* Interactive Quiz Renderer */}
              {quizQuestions.length > 0 && (
                <div className="mt-12 pt-8 border-t border-slate-800/80 space-y-6">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                    <QuizIcon className="h-5 w-5 text-violet-400" />
                    <span>Interactive Concept Quiz</span>
                  </h2>

                  <div className="space-y-6">
                    {quizQuestions.map((q) => {
                      const selected = selectedAnswers[q.number];
                      const isCorrect = selected === q.correctAnswer;

                      return (
                        <div key={q.number} className="bg-slate-950/30 border border-slate-850 p-5 rounded-2xl space-y-4">
                          <div className="font-bold text-xs text-slate-200 obsidian-preview select-text space-y-2">
                            <span className="text-violet-400 block font-extrabold uppercase tracking-wider text-[10px] mb-1">Question {q.number}:</span>
                            <ReactMarkdown components={renderCodeBlock}>
                              {q.question}
                            </ReactMarkdown>
                          </div>

                          <div className="grid grid-cols-1 gap-2">
                            {q.options.map((opt) => {
                              const isOptionSelected = selected === opt.key;
                              const showCorrect = quizSubmitted && opt.key === q.correctAnswer;
                              const showWrong = quizSubmitted && isOptionSelected && !isCorrect;

                              return (
                                <button
                                  key={opt.key}
                                  onClick={() => handleAnswerSelect(q.number, opt.key)}
                                  className={`w-full text-left p-3.5 rounded-xl border text-[11px] transition-all flex items-center gap-3 cursor-pointer ${
                                    showCorrect
                                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-450 font-bold"
                                      : showWrong
                                        ? "bg-rose-500/10 border-rose-500/30 text-rose-450 font-bold"
                                        : isOptionSelected
                                          ? "bg-violet-500/10 border-violet-500/30 text-violet-450 font-bold"
                                          : "bg-slate-950/40 border-slate-850 text-slate-400 hover:bg-slate-900/40 hover:text-slate-200"
                                  }`}
                                  disabled={quizSubmitted}
                                >
                                  <div className={`h-4.5 w-4.5 rounded-full border flex items-center justify-center shrink-0 text-[10px] ${
                                    showCorrect
                                      ? "border-emerald-500 bg-emerald-500 text-[#05060f] font-bold"
                                      : showWrong
                                        ? "border-rose-500 bg-rose-500 text-slate-100 font-bold"
                                        : isOptionSelected
                                          ? "border-violet-500 bg-violet-500 text-[#05060f] font-bold"
                                          : "border-slate-700 text-slate-500"
                                  }`}>
                                    {opt.key}
                                  </div>
                                  <span>{opt.text}</span>
                                </button>
                              );
                            })}
                          </div>

                          {quizSubmitted && (
                            <div className={`p-4 rounded-xl text-[11px] leading-relaxed border ${
                              isCorrect 
                                ? "bg-emerald-500/5 border-emerald-500/10 text-slate-350"
                                : "bg-rose-500/5 border-rose-500/10 text-slate-350"
                            }`}>
                              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] mb-1.5">
                                {isCorrect ? (
                                  <span className="text-emerald-400">✔ Correct Answer</span>
                                ) : (
                                  <span className="text-rose-400">✘ Incorrect Answer (Correct is {q.correctAnswer})</span>
                                )}
                              </div>
                              <div className="space-y-1">
                                <strong className="text-slate-250 block font-bold uppercase tracking-wider text-[10px]">Explanation:</strong>
                                <div className="text-slate-350 select-text">
                                  <ReactMarkdown components={renderCodeBlock}>
                                    {q.explanation}
                                  </ReactMarkdown>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!quizSubmitted ? (
                    <button
                      onClick={handleSubmitQuiz}
                      className="px-5 py-3 bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-violet-500/10 w-full sm:w-auto cursor-pointer"
                    >
                      Submit Quiz Answers
                    </button>
                  ) : (
                    <div className="bg-slate-950/40 border border-slate-850 p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Quiz Results</span>
                        <p className="text-xl font-extrabold text-slate-200">
                          Score: <span className={score !== null && score >= 80 ? "text-emerald-450" : "text-violet-400"}>{score}%</span>
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          handleCompleteLesson();
                          setIsFullScreen(false);
                        }}
                        disabled={completeLoading}
                        className="px-5 py-3 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-widest transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {completeLoading ? (
                          <span className="inline-flex items-center gap-2">
                            <div className="animate-spin rounded-full h-3 w-3 border border-slate-900 border-t-violet-250" />
                            Completing...
                          </span>
                        ) : (
                          "Complete & Exit Fullscreen"
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
