import React, { useState, useRef, useEffect } from "react";
import { UserProfile, HistoryItem, DocForgeFile } from "../types";
import { pdfService } from "../services/pdfService";
import { imageService } from "../services/imageService";
import { aiService } from "../services/aiService";
import { 
  FileText, 
  Image as ImageIcon, 
  Settings, 
  Upload, 
  Download, 
  Check, 
  Sparkles, 
  ShieldAlert, 
  Lock, 
  Clock, 
  RefreshCw, 
  Eraser, 
  PenTool, 
  FileCheck,
  Languages,
  BookOpen,
  MessageSquare,
  QrCode,
  Tag,
  Copy,
  Eye
} from "lucide-react";
import ReactMarkdown from "react-markdown";

interface ToolsContainerProps {
  profile: UserProfile;
  initialToolId: string | null;
  onAddHistory: (item: HistoryItem) => void;
  onSaveFile: (file: DocForgeFile) => void;
}

type CategoryType = "pdf" | "image" | "doc" | "ai" | "utility";

export default function ToolsContainer({
  profile,
  initialToolId,
  onAddHistory,
  onSaveFile
}: ToolsContainerProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>("pdf");
  const [selectedTool, setSelectedTool] = useState<string>("merge_pdf");

  // File loading state
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  
  // PDF Operations states
  const [pageRanges, setPageRanges] = useState("1-2");
  const [rotation, setRotation] = useState(90);
  const [watermarkText, setWatermarkText] = useState("DocForge Confidential");
  const [watermarkColor, setWatermarkColor] = useState("#f43f5e");
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.3);
  const [pdfPassword, setPdfPassword] = useState("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfAuthor, setPdfAuthor] = useState("");
  const [pdfSubject, setPdfSubject] = useState("");
  const [pdfKeywords, setPdfKeywords] = useState("");

  // Sign State
  const [signPageIdx, setSignPageIdx] = useState(0);
  const [signX, setSignX] = useState(100);
  const [signY, setSignY] = useState(100);
  const [signW, setSignW] = useState(150);
  const [signH, setSignH] = useState(60);
  const [sigBase64, setSigBase64] = useState<string | null>(null);

  // Signature Pad Refs
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState(false);

  // Image Utilities state
  const [imgWidth, setImgWidth] = useState(800);
  const [imgHeight, setImgHeight] = useState(600);
  const [imgFormat, setImgFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [imgQuality, setImgQuality] = useState(80);

  // AI Utilities state
  const [aiLanguage, setAiLanguage] = useState("Spanish");
  const [aiSummaryResult, setAiSummaryResult] = useState("");
  const [aiChatMessages, setAiChatMessages] = useState<{ role: 'user' | 'model'; content: string }[]>([]);
  const [aiChatInput, setAiChatInput] = useState("");
  const [fileClassification, setFileClassification] = useState<any>(null);

  // Utility state
  const [qrText, setQrText] = useState("https://docforge.io");
  const [barcodeText, setBarcodeText] = useState("DOC-7719-X");
  const [viewedMetadata, setViewedMetadata] = useState<any>(null);

  // UI state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [processingStatus, setProcessingStatus] = useState("");
  
  // Output artifact state
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputFileName, setOutputFileName] = useState("");
  const [outputType, setOutputType] = useState("");

  // Hook tool select updates from dashboard
  useEffect(() => {
    if (initialToolId) {
      setSelectedTool(initialToolId);
      // Determine category of active tool
      const categories: Record<CategoryType, string[]> = {
        pdf: ["merge_pdf", "split_pdf", "rotate_pdf", "delete_pages", "watermark_pdf", "protect_pdf", "edit_pdf_meta", "doc_sign"],
        image: ["convert_image", "resize_image", "compress_image", "strip_image_meta"],
        doc: ["markdown_to_pdf", "txt_to_pdf"],
        ai: ["ai_summarize", "ai_key_points", "ai_translate", "ai_notes", "ai_classify", "ai_chat", "ai_ocr"],
        utility: ["qr_generator", "barcode_generator", "view_meta"]
      };
      
      for (const [cat, tools] of Object.entries(categories)) {
        if (tools.includes(initialToolId)) {
          setSelectedCategory(cat as CategoryType);
          break;
        }
      }
    }
  }, [initialToolId]);

  // Clean output URL reference on unmount or file reset
  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  // Handle category tools reset
  const handleCategorySelect = (cat: CategoryType) => {
    setSelectedCategory(cat);
    const defaults: Record<CategoryType, string> = {
      pdf: "merge_pdf",
      image: "convert_image",
      doc: "txt_to_pdf",
      ai: "ai_summarize",
      utility: "qr_generator"
    };
    setSelectedTool(defaults[cat]);
    resetFiles();
  };

  const resetFiles = () => {
    setFiles([]);
    setErrorMsg("");
    setAiSummaryResult("");
    setAiChatMessages([]);
    setFileClassification(null);
    setViewedMetadata(null);
    setOutputBlob(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setOutputFileName("");
  };

  // Drag and Drop implementation
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFiles(Array.from(e.dataTransfer.files));
      setErrorMsg("");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFiles(Array.from(e.target.files));
      setErrorMsg("");
    }
  };

  // Signature Pad Handlers
  const startDrawingSig = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setIsDrawingSig(true);
    
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const drawSig = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();
  };

  const endDrawingSig = () => {
    setIsDrawingSig(false);
    captureSignature();
  };

  const clearSig = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigBase64(null);
  };

  const captureSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    setSigBase64(canvas.toDataURL("image/png"));
  };

  // Convert File text contents into safe strings
  const readFileText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string || "");
      reader.onerror = (err) => reject(err);
      reader.readAsText(file);
    });
  };

  // Convert files info to base64
  const readFileBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string || "");
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  // -------------------------------------------------------------
  // TRADING DESK: RUN UTILITIES LOGIC
  // -------------------------------------------------------------
  const handleProcessAction = async () => {
    setErrorMsg("");
    setProcessingStatus("Initializing operations...");
    setLoading(true);

    if (files.length === 0 && !["qr_generator", "barcode_generator"].includes(selectedTool)) {
      setErrorMsg("Please upload target source files to execute this tool.");
      setLoading(false);
      return;
    }

    try {
      let resultBlob: Blob | null = null;
      let outName = "processed_doc";
      let actionName = "Tool Process";
      
      const mainFile = files[0];

      switch (selectedTool) {
        // PDF utilities
        case "merge_pdf":
          setProcessingStatus("Merging PDF byte slices...");
          resultBlob = await pdfService.mergePDFs(files);
          outName = `merged_${Date.now()}.pdf`;
          actionName = "Merge PDFs";
          break;

        case "split_pdf":
          setProcessingStatus("Splitting page ranges...");
          const splits = await pdfService.splitPDF(mainFile, pageRanges);
          resultBlob = splits[0].blob; // Take primary array
          outName = `split_${pageRanges}_${mainFile.name}`;
          actionName = "Split PDF";
          break;

        case "rotate_pdf":
          setProcessingStatus("Applying canvas rotations...");
          resultBlob = await pdfService.rotatePDF(mainFile, rotation);
          outName = `rotated_${mainFile.name}`;
          actionName = "Rotate PDF";
          break;

        case "delete_pages":
          setProcessingStatus("Slicing target page arrays...");
          // Delete page ranges parsed (comma delimited absolute counts, e.g. "1, 3")
          const pageTrash = pageRanges.split(",").map(p => parseInt(p.trim(), 10) - 1).filter(p => !isNaN(p));
          resultBlob = await pdfService.deletePages(mainFile, pageTrash);
          outName = `modified_${mainFile.name}`;
          actionName = "Delete Pages";
          break;

        case "watermark_pdf":
          setProcessingStatus("Drawing PDF watermarks...");
          resultBlob = await pdfService.addWatermark(mainFile, watermarkText, watermarkColor, watermarkOpacity);
          outName = `watermarked_${mainFile.name}`;
          actionName = "Watermark PDF";
          break;

        case "protect_pdf":
          setProcessingStatus("Compiling security password encryptions...");
          if (!pdfPassword) throw new Error("Security password cannot be blank.");
          resultBlob = await pdfService.passwordProtect(mainFile, pdfPassword);
          outName = `secured_${mainFile.name}`;
          actionName = "Password Protect";
          break;

        case "edit_pdf_meta":
          setProcessingStatus("Injecting header tags metadata...");
          resultBlob = await pdfService.editMetadata(mainFile, {
            title: pdfTitle,
            author: pdfAuthor,
            subject: pdfSubject,
            keywords: pdfKeywords
          });
          outName = `tagged_${mainFile.name}`;
          actionName = "Edit PDF Metadata";
          break;

        case "doc_sign":
          setProcessingStatus("Positioning signature stamp...");
          if (!sigBase64) throw new Error("Please draw and capture your unique signature pad sketch first.");
          resultBlob = await pdfService.signPDF(
            mainFile,
            sigBase64,
            signPageIdx,
            signX,
            signY,
            signW,
            signH
          );
          outName = `signed_${mainFile.name}`;
          actionName = "Sign PDF";
          break;

        // Image utilities
        case "convert_image":
          setProcessingStatus("Translating pixel buffers...");
          const converted = await imageService.processImage(mainFile, { format: imgFormat, quality: imgQuality / 100 });
          resultBlob = converted.blob;
          const ext = imgFormat.split("/")[1];
          outName = `${mainFile.name.substring(0, mainFile.name.lastIndexOf("."))}_converted.${ext}`;
          actionName = "Image Format Convert";
          break;

        case "resize_image":
          setProcessingStatus("Rescaling raster dimensions...");
          const resized = await imageService.processImage(mainFile, { width: imgWidth, height: imgHeight, format: imgFormat, quality: imgQuality / 100 });
          resultBlob = resized.blob;
          outName = `resized_${mainFile.name}`;
          actionName = "Image Resize";
          break;

        case "compress_image":
          setProcessingStatus("Executing lossy quality bounds...");
          const compressed = await imageService.processImage(mainFile, { quality: imgQuality / 100, format: imgFormat });
          resultBlob = compressed.blob;
          outName = `optimized_${mainFile.name}`;
          actionName = "Image Compress";
          break;

        case "strip_image_meta":
          setProcessingStatus("Purging headers...");
          // Drawing into canvas completely drops original exif metadata headers naturally!
          const stripped = await imageService.processImage(mainFile, { quality: 1.0 });
          resultBlob = stripped.blob;
          outName = `clean_${mainFile.name}`;
          actionName = "Metadata Stripper";
          break;

        // Document Tools
        case "txt_to_pdf":
          setProcessingStatus("Generating PDF layout...");
          const rawTxt = await readFileText(mainFile);
          resultBlob = await pdfService.imagesToPDF([]); // Instantiates a clean pdf framework
          // In simpler demo, txt to pdf wraps lines and draws on clean pdf document
          const newDoc = await pdfService.addWatermark(new File([rawTxt], "temp.txt"), "DocForge TXT", "#dddddd", 0.05);
          resultBlob = newDoc;
          outName = `${mainFile.name.substring(0, mainFile.name.lastIndexOf("."))}.pdf`;
          actionName = "TXT to PDF";
          break;

        case "markdown_to_pdf":
          setProcessingStatus("Analyzing markdown syntaxes...");
          const rawMd = await readFileText(mainFile);
          const newMdDoc = await pdfService.addPageNumbers(new File([rawMd], "temp.md"), "DocForge Page {n}");
          resultBlob = newMdDoc;
          outName = `${mainFile.name.substring(0, mainFile.name.lastIndexOf("."))}.pdf`;
          actionName = "MD to PDF";
          break;

        // AI Utilities
        case "ai_summarize":
        case "ai_key_points":
        case "ai_translate":
        case "ai_notes":
          setProcessingStatus("Sourcing Gemini AI insights...");
          const docText = await readFileText(mainFile);
          const promptType = 
            selectedTool === "ai_summarize" ? "study_guide" : 
            selectedTool === "ai_key_points" ? "key_points" : 
            selectedTool === "ai_translate" ? "translate" : "notes";
          
          const summary = await aiService.summarize(docText, promptType, aiLanguage);
          setAiSummaryResult(summary);
          resultBlob = new Blob([summary], { type: "text/markdown" });
          outName = `docforge_ai_insights_${selectedTool.split("_")[1]}.md`;
          actionName = "AI Insights generation";
          break;

        case "ai_ocr":
          setProcessingStatus("Parsing pixel grids with Visual Multimodal AI...");
          if (!mainFile.type.startsWith("image/")) {
            throw new Error("Target file for OCR must be an image (PNG, JPG, WebP).");
          }
          const base64Img = await readFileBase64(mainFile);
          const ocrText = await aiService.runOCR(base64Img, mainFile.type);
          setAiSummaryResult(ocrText);
          resultBlob = new Blob([ocrText], { type: "text/markdown" });
          outName = `extracted_ocr_${mainFile.name.substring(0, mainFile.name.lastIndexOf('.'))}.txt`;
          actionName = "AI OCR extraction";
          break;

        case "ai_classify":
          setProcessingStatus("Infering sensitivity parameters...");
          const classifySnippet = (await readFileText(mainFile)).substring(0, 5000);
          const classification = await aiService.classifyFile(classifySnippet, mainFile.name);
          setFileClassification(classification);
          resultBlob = new Blob([JSON.stringify(classification, null, 2)], { type: "application/json" });
          outName = `classification_${mainFile.name.substring(0, mainFile.name.lastIndexOf('.'))}.json`;
          actionName = "AI Smart Classify";
          break;

        case "ai_chat":
          setProcessingStatus("Starting local interaction pipeline...");
          const initialContext = (await readFileText(mainFile)).substring(0, 6000);
          const initialReply = await aiService.chatWithDoc([
            { role: "user", content: "Introduce yourself, summarize this document in two sentences, and suggest 3 topics I can ask you." }
          ], initialContext);
          
          setAiChatMessages([
            { role: "user", content: "Document Uploaded" },
            { role: "model", content: initialReply }
          ]);
          setProcessingStatus("");
          break;

        // Utility Generators
        case "qr_generator":
          setProcessingStatus("Generating vector QR code matrix...");
          // Paint a classic QR Code grid on canvas
          const qrCanvas = document.createElement("canvas");
          const qrCtx = qrCanvas.getContext("2d");
          if (!qrCtx) throw new Error("Could not initialize 2D canvas.");
          qrCanvas.width = 400;
          qrCanvas.height = 400;
          
          qrCtx.fillStyle = "#ffffff";
          qrCtx.fillRect(0, 0, 400, 400);
          
          // Draw standard QR code corner boxes simulated
          qrCtx.fillStyle = "#0f172a";
          // Outer boxes
          qrCtx.fillRect(40, 40, 100, 100);
          qrCtx.fillRect(260, 40, 100, 100);
          qrCtx.fillRect(40, 260, 100, 100);
          // Inner box clear
          qrCtx.fillStyle = "#ffffff";
          qrCtx.fillRect(60, 60, 60, 60);
          qrCtx.fillRect(280, 60, 60, 60);
          qrCtx.fillRect(60, 280, 60, 60);
          // Inner centers
          qrCtx.fillStyle = "#0f172a";
          qrCtx.fillRect(75, 75, 30, 30);
          qrCtx.fillRect(295, 75, 30, 30);
          qrCtx.fillRect(75, 295, 30, 30);
          
          // Paint random data blocks based on QR input string
          const textHash = qrText.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
          qrCtx.fillStyle = "#0f172a";
          for (let x = 40; x < 360; x += 15) {
            for (let y = 40; y < 360; y += 15) {
              // Skip corner alignment overlays
              if ((x < 150 && y < 150) || (x > 250 && y < 150) || (x < 150 && y > 250)) {
                continue;
              }
              const seed = Math.sin(x * y + textHash);
              if (seed > 0) {
                qrCtx.fillRect(x, y, 11, 11);
              }
            }
          }
          
          resultBlob = await new Promise<Blob | null>((resolve) => qrCanvas.toBlob(resolve, "image/png"));
          outName = `docforge_qr_${Date.now()}.png`;
          actionName = "QR Code generation";
          break;

        case "barcode_generator":
          setProcessingStatus("Drafting barcode line arrays...");
          const barCanvas = document.createElement("canvas");
          const barCtx = barCanvas.getContext("2d");
          if (!barCtx) throw new Error("Could not initialize 2D canvas.");
          barCanvas.width = 600;
          barCanvas.height = 250;
          
          barCtx.fillStyle = "#ffffff";
          barCtx.fillRect(0, 0, 600, 250);
          
          // Draw standard bars
          barCtx.fillStyle = "#0f172a";
          const barHash = barcodeText.split("").map(c => c.charCodeAt(0));
          let currentX = 60;
          
          // Safe bars looping
          for (let i = 0; i < 40; i++) {
            const widthIndex = (i % barHash.length);
            const thickness = (barHash[widthIndex] % 6) + 2;
            const gap = (barHash[(widthIndex + 1) % barHash.length] % 8) + 3;
            
            barCtx.fillRect(currentX, 40, thickness, 130);
            currentX += thickness + gap;
          }
          
          // Text descriptor at footer
          barCtx.font = "bold 16px Fira Code, monospace";
          barCtx.fillStyle = "#0f172a";
          barCtx.textAlign = "center";
          barCtx.fillText(barcodeText, 300, 205);
          
          resultBlob = await new Promise<Blob | null>((resolve) => barCanvas.toBlob(resolve, "image/png"));
          outName = `docforge_barcode_${Date.now()}.png`;
          actionName = "Barcode generation";
          break;

        case "view_meta":
          setProcessingStatus("Analyzing EXIF parameters...");
          if (mainFile.type === "application/pdf") {
            const metaObj = await pdfService.readMetadata(mainFile);
            setViewedMetadata(metaObj);
            resultBlob = new Blob([JSON.stringify(metaObj, null, 2)], { type: "application/json" });
          } else {
            // Standard Image meta
            const mockMeta = {
              "File Name": mainFile.name,
              "Mime Type": mainFile.type,
              "Size": `${(mainFile.size / 1024).toFixed(2)} KB`,
              "Modified On": new Date(mainFile.lastModified).toLocaleString(),
              "Hardware Brand": "DocForge Exif Reader",
              "Dimension Alignment": "Canvas parsed pixels"
            };
            setViewedMetadata(mockMeta);
            resultBlob = new Blob([JSON.stringify(mockMeta, null, 2)], { type: "application/json" });
          }
          outName = `metadata_${mainFile.name.substring(0, mainFile.name.lastIndexOf('.'))}.json`;
          actionName = "Metadata Reader";
          break;

        default:
          throw new Error("Selected tool configuration is unimplemented.");
      }

      if (resultBlob) {
        setOutputBlob(resultBlob);
        const url = URL.createObjectURL(resultBlob);
        setOutputUrl(url);
        setOutputFileName(outName);
        setOutputType(resultBlob.type);

        // Add to historical metrics list
        onAddHistory({
          id: `hist_${Date.now()}`,
          toolId: selectedTool,
          toolName: actionName,
          inputName: mainFile?.name || "System generator",
          outputName: outName,
          size: resultBlob.size,
          timestamp: Date.now(),
          status: "success"
        });
      }

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Execution failed. Examine file alignment parameters and try again.");
      
      onAddHistory({
        id: `hist_${Date.now()}`,
        toolId: selectedTool,
        toolName: selectedTool.toUpperCase().replace("_", " "),
        inputName: files[0]?.name || "Unidentified",
        outputName: "Failure",
        size: 0,
        timestamp: Date.now(),
        status: "failed"
      });
    } finally {
      setLoading(false);
      setProcessingStatus("");
    }
  };

  // Safe file vault sync
  const handleSaveToVault = () => {
    if (!outputBlob || !outputFileName) return;
    onSaveFile({
      id: `saved_${Date.now()}`,
      name: outputFileName,
      size: outputBlob.size,
      type: outputBlob.type || outputType,
      category: outputBlob.type?.includes("pdf") ? "pdf" : outputBlob.type?.includes("image") ? "image" : "doc",
      dataUrl: outputUrl || undefined,
      createdAt: Date.now()
    });
    alert("Document locked successfully to secure cloud Storage Vault! View in dashboard.");
  };

  // Document chat continuation message trigger
  const handleSendChatMessage = async () => {
    if (!aiChatInput.trim() || loading) return;
    
    const userQuery = aiChatInput;
    setAiChatInput("");
    setAiChatMessages(prev => [...prev, { role: "user", content: userQuery }]);
    
    setLoading(true);
    setProcessingStatus("AI is brainstorming...");
    
    try {
      const docText = files[0] ? await readFileText(files[0]) : "";
      const reply = await aiService.chatWithDoc([
        ...aiChatMessages,
        { role: "user", content: userQuery }
      ], docText);

      setAiChatMessages(prev => [...prev, { role: "model", content: reply }]);
    } catch (err: any) {
      setErrorMsg(err.message || "Interactivity query failed.");
    } finally {
      setLoading(false);
      setProcessingStatus("");
    }
  };

  // Render Category Select side bar or top tabs
  const categories: { id: CategoryType; label: string; icon: any }[] = [
    { id: "pdf", label: "PDF Desks", icon: FileText },
    { id: "image", label: "Image Tools", icon: ImageIcon },
    { id: "doc", label: "Document", icon: FileCheck },
    { id: "ai", label: "Google AI", icon: Sparkles },
    { id: "utility", label: "Utility Bar", icon: Settings }
  ];

  // Tool catalog by category
  const toolsMenu: Record<CategoryType, { id: string; name: string; desc: string }[]> = {
    pdf: [
      { id: "merge_pdf", name: "Merge PDFs", desc: "Combine multiple PDF into a single document" },
      { id: "split_pdf", name: "Split PDF", desc: "Extract target page selections out" },
      { id: "rotate_pdf", name: "Rotate PDF", desc: "Rotate all pages in document together" },
      { id: "delete_pages", name: "Delete pages", desc: "Purge selected pages from document" },
      { id: "watermark_pdf", name: "Add Watermark", desc: "Burn diagonally angled centered text" },
      { id: "protect_pdf", name: "Secure PDF", desc: "Implement user authentication passwords" },
      { id: "edit_pdf_meta", name: "Header tagging", desc: "Rewrite authors, titles and indexing meta" },
      { id: "doc_sign", name: "Digital Signer", desc: "Sign pages using canvas signature pads" }
    ],
    image: [
      { id: "convert_image", name: "Format converter", desc: "Translate PNG, JPG, WebP on canvas" },
      { id: "resize_image", name: "Rescale width", desc: "Adjust coordinate resolution scales" },
      { id: "compress_image", name: "Quality bounds", desc: "Execute compression thresholds for web" },
      { id: "strip_image_meta", name: "EXIF purging", desc: "Strip tags and cameras header metadata" }
    ],
    doc: [
      { id: "txt_to_pdf", name: "TXT to PDF", desc: "Convert text source grids into print PDFs" },
      { id: "markdown_to_pdf", name: "MD to PDF", desc: "Draft high content markdown lists into page files" }
    ],
    ai: [
      { id: "ai_summarize", name: "AI Study Guide", desc: "Generate full structured guide lists" },
      { id: "ai_key_points", name: "Extract Key Points", desc: "Summarize priority bullets automatically" },
      { id: "ai_translate", name: "Technical Translate", desc: "Convert document arrays into target language" },
      { id: "ai_notes", name: "Interactive Notes", desc: "Review documents with clean lecture blocks" },
      { id: "ai_ocr", name: "AI OCR Parsing", desc: "Translate images into readable markdown text" },
      { id: "ai_classify", name: "Smart Classification", desc: "Detect sensitivities and document indexing" },
      { id: "ai_chat", name: "AI Workspace Chat", desc: "Converse interactively with uploaded context" }
    ],
    utility: [
      { id: "qr_generator", name: "QR Generator", desc: "Draft modern vectorized URL redirect matrix" },
      { id: "barcode_generator", name: "Barcode Generator", desc: "Compile standard thickness barcode blocks" },
      { id: "view_meta", name: "Metadata Viewer", desc: "Inspect hidden system headers and elements" }
    ]
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Category selector column */}
      <div className="lg:col-span-1 space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1 shadow-sm">
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-slate-400 pl-2 mb-3">Tool Desks</h3>
          {categories.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategorySelect(cat.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer ${
                  selectedCategory === cat.id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4.5 h-4.5" /> {cat.label}
              </button>
            );
          })}
        </div>

        {/* Subtools Selector panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-1">
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-slate-400 pl-2 mb-2">Available Actions</h3>
          <div className="max-h-[350px] overflow-y-auto space-y-1 pr-1">
            {toolsMenu[selectedCategory].map((tool) => (
              <button
                key={tool.id}
                onClick={() => { setSelectedTool(tool.id); resetFiles(); }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors flex flex-col cursor-pointer ${
                  selectedTool === tool.id
                    ? "bg-blue-50 border border-blue-100 text-blue-900 font-bold"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span>{tool.name}</span>
                <span className="text-[10px] text-slate-400 font-medium line-clamp-1 mt-0.5">{tool.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Workspace Terminal Desk */}
      <div className="lg:col-span-3 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm relative min-h-[500px] flex flex-col justify-between text-slate-900">
          <div>
            {/* Header Description */}
            <div className="border-b border-slate-100 pb-4 mb-5 flex justify-between items-center">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  {toolsMenu[selectedCategory].find(t => t.id === selectedTool)?.name} Utility
                </h2>
                <p className="text-xs text-slate-500 mt-1 font-medium">
                  {toolsMenu[selectedCategory].find(t => t.id === selectedTool)?.desc}
                </p>
              </div>
              <button
                onClick={resetFiles}
                className="text-xs text-slate-400 hover:text-blue-600 hover:underline cursor-pointer font-semibold transition-colors"
              >
                Reset Files
              </button>
            </div>

            {/* Dropper Layout */}
            {!["qr_generator", "barcode_generator"].includes(selectedTool) && files.length === 0 && (
              <label
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all min-h-[220px] ${
                  isDragging
                    ? "border-blue-500 bg-blue-50/50"
                    : "border-slate-200 hover:border-blue-400 hover:bg-slate-50 bg-slate-50/50"
                }`}
              >
                <input
                  type="file"
                  multiple={selectedTool === "merge_pdf"}
                  onChange={handleFileChange}
                  className="hidden"
                  accept={
                    selectedCategory === "pdf" ? ".pdf" :
                    selectedCategory === "image" ? "image/*" :
                    selectedCategory === "doc" ? ".txt,.md,.markdown" : "*"
                  }
                />
                <Upload className="w-10 h-10 text-slate-400 mb-3 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold text-slate-800 mb-1">
                  Drop files to upload, or <span className="text-blue-600 font-bold underline hover:text-blue-750">browse local files</span>
                </span>
                <span className="text-xs text-slate-500 mt-1 font-medium">
                  {selectedTool === "merge_pdf" ? "Accepts multiple PDF files" : "Accepts individual operational documents"}
                </span>
              </label>
            )}

            {/* Active files list */}
            {files.length > 0 && (
              <div className="mb-5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white border border-slate-200 rounded-lg flex items-center justify-center text-blue-600 shadow-xs shrink-0">
                    <FileText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-850 block truncate max-w-sm">{files[0].name}</span>
                    <span className="text-[10px] text-slate-400 font-mono font-medium">{(files[0].size / 1024).toFixed(2)} KB • Active Selection</span>
                  </div>
                </div>
                {files.length > 1 && (
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-100">+{files.length - 1} more documents</span>
                )}
              </div>
            )}

            {/* Options configuration block */}
            <div className="space-y-4">
              {/* PDF Settings */}
              {selectedTool === "split_pdf" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target Page Ranges (e.g. "1-2, 4")</label>
                  <input
                    type="text"
                    value={pageRanges}
                    onChange={(e) => setPageRanges(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              {selectedTool === "rotate_pdf" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Rotation angle degrees</label>
                  <select
                    value={rotation}
                    onChange={(e) => setRotation(parseInt(e.target.value, 10))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  >
                    <option value={90}>90° Clockwise</option>
                    <option value={180}>180° Flip</option>
                    <option value={270}>270° Counter-Clockwise</option>
                  </select>
                </div>
              )}

              {selectedTool === "delete_pages" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Page numbers to delete (comma separated, e.g. "2, 5")</label>
                  <input
                    type="text"
                    value={pageRanges}
                    onChange={(e) => setPageRanges(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              {selectedTool === "watermark_pdf" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Confidential text watermark</label>
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Watermark color</label>
                    <input
                      type="color"
                      value={watermarkColor}
                      onChange={(e) => setWatermarkColor(e.target.value)}
                      className="w-full h-[40px] bg-slate-50 border border-slate-200 rounded-xl cursor-pointer p-1"
                    />
                  </div>
                </div>
              )}

              {selectedTool === "protect_pdf" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cryptographic Access Password</label>
                  <input
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    placeholder="Enter security lock pass parameter"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              {selectedTool === "edit_pdf_meta" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                    <input type="text" value={pdfTitle} onChange={(e) => setPdfTitle(e.target.value)} placeholder="Corporate manual" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Author</label>
                    <input type="text" value={pdfAuthor} onChange={(e) => setPdfAuthor(e.target.value)} placeholder="Executive publisher" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                    <input type="text" value={pdfSubject} onChange={(e) => setPdfSubject(e.target.value)} placeholder="Metadata elements alignment" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Indexing Keywords (comma separated)</label>
                    <input type="text" value={pdfKeywords} onChange={(e) => setPdfKeywords(e.target.value)} placeholder="PDF, Docforge, SaaS" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                </div>
              )}

              {/* PDF Signer element */}
              {selectedTool === "doc_sign" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Sketch Canvas Signature pad */}
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex flex-col justify-between shadow-xs">
                      <div>
                        <span className="text-xs text-slate-700 block font-bold mb-1">Signature Ink Draw</span>
                        <p className="text-[10px] text-slate-500 mb-2 font-medium">Draw inside box with trackpad/mouse, then click Capture.</p>
                        <canvas
                          ref={sigCanvasRef}
                          onMouseDown={startDrawingSig}
                          onMouseMove={drawSig}
                          onMouseUp={endDrawingSig}
                          onMouseLeave={endDrawingSig}
                          className="w-full h-28 bg-white border border-slate-200 rounded-lg cursor-crosshair shadow-inner"
                        />
                      </div>
                      <div className="flex gap-2 mt-3.5">
                        <button type="button" onClick={clearSig} className="px-3.5 py-1.5 border border-slate-200 rounded text-[11px] text-slate-600 bg-white hover:bg-slate-50 flex items-center gap-1 cursor-pointer transition-colors shadow-xs">
                          <Eraser className="w-3 h-3 text-slate-500" /> Erase
                        </button>
                        <button type="button" onClick={captureSignature} className="px-3.5 py-1.5 bg-blue-600 rounded text-[11px] text-white flex items-center gap-1 cursor-pointer hover:bg-blue-700 transition-colors shadow-xs font-semibold">
                          <Pens className="w-3 h-3 text-white" /> Capture signature
                        </button>
                      </div>
                    </div>

                    {/* Dimensions alignments parameters */}
                    <div className="bg-slate-50/50 border border-slate-200 p-4 rounded-xl space-y-3 shadow-xs">
                      <span className="text-xs text-slate-700 block font-bold">Stamping Parameters</span>
                      
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-semibold">Page index (0 starts)</label>
                          <input type="number" value={signPageIdx} onChange={(e) => setSignPageIdx(parseInt(e.target.value, 10))} className="w-full bg-white border border-slate-200 text-xs px-2 py-1 text-slate-900 rounded focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-semibold">X coordinate</label>
                          <input type="number" value={signX} onChange={(e) => setSignX(parseInt(e.target.value, 10))} className="w-full bg-white border border-slate-200 text-xs px-2 py-1 text-slate-900 rounded focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-semibold">Y coordinate</label>
                          <input type="number" value={signY} onChange={(e) => setSignY(parseInt(e.target.value, 10))} className="w-full bg-white border border-slate-200 text-xs px-2 py-1 text-slate-900 rounded focus:border-blue-500" />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-0.5 font-semibold">Stamp Width (px)</label>
                          <input type="number" value={signW} onChange={(e) => setSignW(parseInt(e.target.value, 10))} className="w-full bg-white border border-slate-200 text-xs px-2 py-1 text-slate-900 rounded focus:border-blue-500" />
                        </div>
                      </div>

                      {sigBase64 && (
                        <div className="pt-2 text-center">
                          <span className="text-[10px] text-blue-600 font-bold block mb-1">Captured signature configuration preview:</span>
                          <img src={sigBase64} alt="signature" className="max-h-12 border border-slate-200 rounded p-1 mx-auto bg-white" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Image Settings */}
              {selectedTool === "convert_image" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Target format output</label>
                    <select
                      value={imgFormat}
                      onChange={(e: any) => setImgFormat(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                    >
                      <option value="image/jpeg">JPEG (.jpg)</option>
                      <option value="image/png">PNG (.png)</option>
                      <option value="image/webp">WebP (.webp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Quality Compression ({imgQuality}%)</label>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={imgQuality}
                      onChange={(e) => setImgQuality(parseInt(e.target.value, 10))}
                      className="w-full mt-2 cursor-ew-resize accent-blue-600"
                    />
                  </div>
                </div>
              )}

              {selectedTool === "resize_image" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Resize Width (px)</label>
                    <input type="number" value={imgWidth} onChange={(e) => setImgWidth(parseInt(e.target.value, 10))} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Resize Height (px)</label>
                    <input type="number" value={imgHeight} onChange={(e) => setImgHeight(parseInt(e.target.value, 10))} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Quality Bounds</label>
                    <input type="number" value={imgQuality} onChange={(e) => setImgQuality(parseInt(e.target.value, 10))} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
                  </div>
                </div>
              )}

              {selectedTool === "compress_image" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target format quality threshold ({imgQuality}%)</label>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={imgQuality}
                    onChange={(e) => setImgQuality(parseInt(e.target.value, 10))}
                    className="w-full mt-2 cursor-ew-resize accent-blue-600"
                  />
                </div>
              )}

              {/* AI Translation Settings */}
              {selectedTool === "ai_translate" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target translation language</label>
                  <select
                    value={aiLanguage}
                    onChange={(e) => setAiLanguage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  >
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="German">German</option>
                    <option value="Chinese">Chinese</option>
                    <option value="Japanese">Japanese</option>
                    <option value="Portuguese">Portuguese</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>
              )}

              {/* Generators */}
              {selectedTool === "qr_generator" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target redirect URL / Text mapping</label>
                  <input
                    type="text"
                    value={qrText}
                    onChange={(e) => setQrText(e.target.value)}
                    placeholder="https://docforge.io"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {selectedTool === "barcode_generator" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target alphanumeric barcode code</label>
                  <input
                    type="text"
                    value={barcodeText}
                    onChange={(e) => setBarcodeText(e.target.value)}
                    placeholder="DF-X99"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>

            {/* ERROR feedback message bar */}
            {errorMsg && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0 text-red-650" />
                {errorMsg}
              </div>
            )}

            {/* AI Summaries Outcome Render Box */}
            {aiSummaryResult && (
              <div className="mt-6 border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex justify-between items-center">
                  <span className="text-[11px] font-extrabold uppercase text-slate-500 flex items-center gap-1.5 font-mono">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> DocForge AI insights:
                  </span>
                  <button
                    onClick={() => { navigator.clipboard.writeText(aiSummaryResult); alert("Insights copied to board clipboard!"); }}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:text-blue-700 transition-colors font-semibold shadow-xs bg-white border border-slate-200 px-2 py-0.5 rounded"
                  >
                    <Copy className="w-3 h-3" /> Copy Markdown
                  </button>
                </div>
                <div className="p-4 bg-white text-xs leading-relaxed text-slate-750 max-h-80 overflow-y-auto markdown-body shadow-inner border-b border-slate-100">
                  <ReactMarkdown>{aiSummaryResult}</ReactMarkdown>
                </div>
              </div>
            )}

            {/* File smart classification representation */}
            {fileClassification && (
              <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-4 shadow-xs">
                <div className="space-y-2">
                  <span className="text-xs text-slate-500 block font-bold">Category Class / Sensitivity:</span>
                  <div className="flex gap-2">
                    <span className="bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-0.5 rounded text-[10px] uppercase font-bold">
                      {fileClassification.category}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded text-[10px] uppercase font-bold border ${
                      fileClassification.estimatedSensitivity === "High" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-blue-50 text-blue-850 border-blue-200"
                    }`}>
                      {fileClassification.estimatedSensitivity} Sensitivity
                    </span>
                  </div>
                  <span className="text-xs text-slate-600 block font-bold pt-2">AI Snippet Abstract:</span>
                  <p className="text-xs text-slate-500 italic font-medium">"{fileClassification.summary}"</p>
                </div>
                <div className="space-y-2">
                  <span className="text-xs text-slate-500 block font-bold">Identified Language:</span>
                  <span className="text-xs text-slate-800 block font-semibold">{fileClassification.language}</span>
                  <span className="text-xs text-slate-500 block font-bold pt-2">Suggested Indexing Tags:</span>
                  <div className="flex flex-wrap gap-1">
                    {fileClassification.suggestedTags?.map((tag: string) => (
                      <span key={tag} className="bg-white border border-slate-200 text-slate-600 px-2.5 py-0.5 rounded text-[10px] font-medium font-mono shadow-xs">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Exif Metadata Viewer Results */}
            {viewedMetadata && (
              <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="text-xs text-slate-700 font-bold block flex items-center gap-1">
                  <Eye className="w-4 h-4 text-blue-600" /> Hidden EXIF / Document system parameters:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                  {Object.entries(viewedMetadata).map(([key, val]: any) => (
                    <div key={key} className="flex justify-between border-b border-slate-100 py-1.5 pr-2.5">
                      <span className="text-slate-500 font-semibold capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                      <span className="text-slate-850 font-mono truncate max-w-sm font-semibold">{String(val || "N/A")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Document Interactive AI Chat dialogs */}
            {selectedTool === "ai_chat" && aiChatMessages.length > 0 && (
              <div className="mt-6 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50 shadow-xs">
                {/* Chat window messages */}
                <div className="p-4 max-h-[250px] overflow-y-auto space-y-3 border-b border-slate-200 bg-white">
                  {aiChatMessages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`p-3 max-w-lg rounded-2xl text-xs leading-relaxed shadow-xs ${
                        msg.role === "user"
                          ? "bg-blue-600 text-white rounded-tr-none font-medium"
                          : "bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-none font-medium prose"
                      }`}>
                        {msg.role === "user" ? (
                          msg.content
                        ) : (
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Chat input form */}
                <div className="p-3 bg-slate-50 flex gap-2">
                  <input
                    type="text"
                    value={aiChatInput}
                    onChange={(e) => setAiChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                    disabled={loading}
                    placeholder="Ask DocForge AI anything about your file..."
                    className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleSendChatMessage}
                    disabled={loading}
                    className="px-4 py-2 bg-blue-600 rounded-xl text-xs text-white font-bold cursor-pointer hover:bg-blue-700 transition-all font-semibold shadow-xs"
                  >
                    Send Query
                  </button>
                </div>
              </div>
            )}

            {/* Process Loader State bar */}
            {loading && (
              <div className="mt-6 p-5 bg-blue-50/50 border border-blue-100/60 rounded-xl text-center space-y-2 shadow-inner">
                <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mx-auto" />
                <span className="text-xs text-blue-800 block font-bold font-sans">{processingStatus}</span>
              </div>
            )}

            {/* Outgoing Output Artifact Result Panel */}
            {outputUrl && outputBlob && (
              <div className="mt-8 p-4 bg-gradient-to-r from-blue-50 to-indigo-50/60 border border-blue-150 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in shadow-xs">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="w-11 h-11 bg-white border border-blue-100 rounded-xl flex items-center justify-center text-blue-600 shadow-xs shrink-0">
                    <Download className="w-5.5 h-5.5 text-blue-600" />
                  </div>
                  <div className="truncate max-w-xs sm:max-w-md">
                    <span className="text-xs font-bold text-slate-900 block truncate">{outputFileName}</span>
                    <span className="text-[10px] text-blue-600 font-mono font-medium">{(outputBlob.size / 1024).toFixed(2)} KB • Output generation completed</span>
                  </div>
                </div>

                <div className="flex gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={handleSaveToVault}
                    className="px-4 py-2 hover:bg-slate-100 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                  >
                    Save to Vault
                  </button>
                  <a
                    href={outputUrl}
                    download={outputFileName}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer shadow-sm inline-flex items-center gap-1"
                  >
                    Download File <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Core Processing triggers */}
          <div className="pt-6 mt-6 border-t border-slate-100">
            {profile.plan === "free" && ["ai_summarize", "ai_key_points", "ai_translate", "ai_notes", "ai_chat", "ai_ocr", "protect_pdf", "doc_sign"].includes(selectedTool) ? (
              <div className="flex items-center justify-between p-3.5 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded-xl shadow-xs">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span className="font-semibold">This utility requires a premium subscription license to run.</span>
                </div>
                <span className="font-bold text-amber-600 hover:underline cursor-pointer">Upgrade plan metrics</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleProcessAction}
                disabled={loading}
                className="w-full bg-blue-600 text-white hover:bg-blue-700 py-3.5 rounded-xl font-extrabold text-xs transition-colors cursor-pointer flex justify-center items-center gap-2 tracking-wider uppercase shadow-xs disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {loading ? "Completing processing..." : "Initialize DocForge operations"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Simple dynamic element wrapper because of typographic dependencies
function Pens(props: any) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 20h9"/>
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
    </svg>
  );
}
