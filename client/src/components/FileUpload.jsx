import { useState } from "react";
import { uploadFile } from "../services/api";

function FileUpload() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [message, setMessage] = useState("");
  const [pdfText, setPdfText] = useState("");

  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setMessage("Please select a file.");
      setPdfText("");
      return;
    }

    try {
      const result = await uploadFile(selectedFile);

      if (result.success) {
        setMessage("✅ File uploaded successfully!");
        setPdfText(result.extractedText || "");
      } else {
        setMessage(result.message);
        setPdfText("");
      }
    } catch (error) {
      console.error(error);
      setMessage("❌ Upload failed.");
      setPdfText("");
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-2xl">
      <h2 className="text-2xl font-bold mb-4">
        📤 Upload Study Material
      </h2>

      <input
        type="file"
        onChange={handleFileChange}
        className="mb-4 block w-full"
      />

      <button
        onClick={handleUpload}
        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
      >
        Upload
      </button>

      {message && (
        <>
          <p className="mt-4 text-gray-700 font-medium">
            {message}
          </p>

          {pdfText && (
            <div className="mt-6">
              <h3 className="text-xl font-semibold mb-2">
                📄 Extracted Text
              </h3>

              <div className="border rounded-lg p-4 bg-gray-50 max-h-96 overflow-y-auto whitespace-pre-wrap">
                {pdfText}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default FileUpload;