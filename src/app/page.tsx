"use client";

import { useState, useRef } from "react";
import CameraComponent from "@/components/CameraComponent";

type Gender = "male" | "female";

export default function Home() {
  const [gender, setGender] = useState<Gender | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleGenderSelect = (selectedGender: Gender) => {
    setGender(selectedGender);
  };

  const handleReset = () => {
    setGender(null);
    setCapturedImage(null);
    // Also reset the file input
    if (uploadInputRef.current) {
      uploadInputRef.current.value = "";
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Image = e.target?.result as string;
        setCapturedImage(base64Image);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerUpload = () => {
    uploadInputRef.current?.click();
  };

  const PageWrapper = ({ children }: { children: React.ReactNode }) => (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 md:p-8 lg:p-12 bg-gray-50">
      <div className="w-full max-w-2xl text-center">
        {children}
      </div>
    </main>
  );

  if (gender && capturedImage) {
    return (
      <PageWrapper>
        <CameraComponent gender={gender} onReset={handleReset} initialImage={capturedImage} />
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <header className="mb-8">
        <h1 className="text-4xl md:text-5xl font-bold text-gray-800">
          Digital Foot Scanner
        </h1>
        <p className="text-lg text-gray-600 mt-2">Get your perfect shoe size in seconds.</p>
      </header>

      {!gender ? (
        <div className="p-6 bg-white rounded-xl shadow-md">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">Step 1: Select a Category</h2>
          <div className="flex justify-center gap-4">
            <button
              onClick={() => handleGenderSelect("male")}
              className="px-8 py-4 bg-sky-500 text-white font-bold rounded-lg shadow-lg hover:bg-sky-600 transition-transform transform hover:scale-105"
            >
              Men's Sizes
            </button>
            <button
              onClick={() => handleGenderSelect("female")}
              className="px-8 py-4 bg-pink-500 text-white font-bold rounded-lg shadow-lg hover:bg-pink-600 transition-transform transform hover:scale-105"
            >
              Women's Sizes
            </button>
          </div>
        </div>
      ) : !capturedImage ? (
        <div className="p-6 bg-white rounded-xl shadow-md w-full">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">Step 2: Provide a Photo</h2>
          <CameraComponent gender={gender} onReset={handleReset} />
          <div className="my-6">
            <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-300"></div>
                <span className="flex-shrink mx-4 text-gray-500">OR</span>
                <div className="flex-grow border-t border-gray-300"></div>
            </div>
            <input
              type="file"
              accept="image/*"
              ref={uploadInputRef}
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              onClick={triggerUpload}
              className="mt-2 w-full px-6 py-3 bg-white border border-gray-300 text-gray-700 font-semibold rounded-lg shadow-sm hover:bg-gray-100"
            >
              Upload a Photo
            </button>
          </div>
        </div>
      ) : null}
    </PageWrapper>
  );
}
