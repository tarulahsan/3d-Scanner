"use client";

import React, { useRef, useCallback, useState, useEffect } from "react";
import Webcam from "react-webcam";
import { getShoeSize, ShoeSize } from "@/lib/sizeChart";
import { z } from "zod";

declare var cv: any;

const measurementSchema = z.object({
  length: z.number().positive("Length must be a positive number."),
  width: z.number().positive("Width must be a positive number."),
});

type CameraComponentProps = {
  gender: "male" | "female";
  onReset: () => void;
  initialImage?: string | null;
};

const A4_RATIO = 297 / 210;
const A4_WIDTH_MM = 210;

const CameraComponent = ({ gender, onReset, initialImage = null }: CameraComponentProps) => {
  const webcamRef = useRef<Webcam>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(initialImage);
  const [measurements, setMeasurements] = useState<{ length: number; width: number } | null>(null);
  const [recommendedSize, setRecommendedSize] = useState<ShoeSize | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cvReady, setCvReady] = useState(false);

  useEffect(() => {
    const checkCv = setInterval(() => {
      if (typeof cv !== 'undefined' && cv.Mat) {
        setCvReady(true);
        clearInterval(checkCv);
      }
    }, 100);
    return () => clearInterval(checkCv);
  }, []);

  useEffect(() => {
    if (initialImage) {
      setCapturedImage(initialImage);
    }
  }, [initialImage]);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setCapturedImage(imageSrc);
      setError(null);
      setMeasurements(null);
      setRecommendedSize(null);
    }
  }, [webcamRef]);

  const handleRetake = () => {
    setCapturedImage(null);
    setMeasurements(null);
    setRecommendedSize(null);
    setError(null);
  };

  useEffect(() => {
    if (capturedImage && cvReady) {
      setIsProcessing(true);

      const processImage = () => {
        try {
          const img = new Image();
          img.src = capturedImage;
          img.onload = () => {
            const src = cv.imread(img);
            // ... (OpenCV logic)
            const gray = new cv.Mat();
            cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
            const blurred = new cv.Mat();
            cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0);
            const edged = new cv.Mat();
            cv.Canny(blurred, edged, 75, 200);

            let contours = new cv.MatVector();
            let hierarchy = new cv.Mat();
            cv.findContours(edged, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

            let paperContour = null;
            let maxArea = 0;

            for (let i = 0; i < contours.size(); ++i) {
              const cnt = contours.get(i);
              const peri = cv.arcLength(cnt, true);
              let approx = new cv.Mat();
              cv.approxPolyDP(cnt, approx, 0.02 * peri, true);

              if (approx.rows === 4) {
                const area = cv.contourArea(approx);
                if (area > maxArea) {
                  maxArea = area;
                  paperContour = approx.clone();
                }
              }
              approx.delete();
              cnt.delete();
            }

            if (!paperContour) {
              setError("Could not find A4 paper. Please ensure it's on a contrasting background and fully visible.");
              setIsProcessing(false); return;
            }

            const corners = [
              { x: paperContour.data32S[0], y: paperContour.data32S[1] },
              { x: paperContour.data32S[2], y: paperContour.data32S[3] },
              { x: paperContour.data32S[4], y: paperContour.data32S[5] },
              { x: paperContour.data32S[6], y: paperContour.data32S[7] },
            ].sort((a, b) => a.y - b.y);

            const topCorners = corners.slice(0, 2).sort((a,b) => a.x - b.x);
            const bottomCorners = corners.slice(2, 4).sort((a,b) => a.x - b.x);

            const tl = topCorners[0];
            const tr = topCorners[1];
            const bl = bottomCorners[0];
            const br = bottomCorners[1];

            const width = Math.max(Math.hypot(br.x - bl.x, br.y - bl.y), Math.hypot(tr.x - tl.x, tr.y - tl.y));
            const height = width * A4_RATIO;

            const srcCorners = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
            const dstCorners = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height]);
            const M = cv.getPerspectiveTransform(srcCorners, dstCorners);

            const warped = new cv.Mat();
            cv.warpPerspective(src, warped, M, new cv.Size(width, height));

            const pixelsPerMm = width / A4_WIDTH_MM;
            const warpedGray = new cv.Mat();
            cv.cvtColor(warped, warpedGray, cv.COLOR_RGBA2GRAY);
            const thresh = new cv.Mat();
            cv.threshold(warpedGray, thresh, 0, 255, cv.THRESH_BINARY_INV | cv.THRESH_OTSU);

            let footContours = new cv.MatVector();
            let footHierarchy = new cv.Mat();
            cv.findContours(thresh, footContours, footHierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

            if (footContours.size() === 0) {
              setError("Could not detect foot on the paper. Please try again.");
              setIsProcessing(false); return;
            }

            let biggestFootContour = footContours.get(0);
            for(let i = 1; i < footContours.size(); i++) {
                if(cv.contourArea(footContours.get(i)) > cv.contourArea(biggestFootContour)) {
                    biggestFootContour = footContours.get(i);
                }
            }
            const rect = cv.boundingRect(biggestFootContour);

            const footLength = rect.height / pixelsPerMm;
            const footWidth = rect.width / pixelsPerMm;

            const validation = measurementSchema.safeParse({
              length: footLength,
              width: footWidth
            });

            if (!validation.success) {
              setError("Measurement validation failed. Please try again.");
            } else {
              const finalMeasurements = validation.data;
              setMeasurements(finalMeasurements);
              setRecommendedSize(getShoeSize(finalMeasurements.length, gender));
            }

            cv.rectangle(warped, new cv.Point(rect.x, rect.y), new cv.Point(rect.x + rect.width, rect.y + rect.height), [0, 255, 0, 255], 2);
            cv.imshow('canvasOutput', warped);

            src.delete(); // cleanup
            setIsProcessing(false);
          };
        } catch (e) {
          console.error(e);
          setError("An unexpected error occurred during processing.");
          setIsProcessing(false);
        }
      };
      processImage();
    }
  }, [capturedImage, cvReady, gender]);

  const showCamera = !initialImage && !capturedImage;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-lg bg-gray-900 rounded-lg overflow-hidden shadow-lg">
        {showCamera ? (
          <>
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              className="w-full"
              videoConstraints={{ width: 1280, height: 720, facingMode: "environment" }}
            />
            <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center pointer-events-none">
              <svg width="90%" height="90%" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg" className="opacity-50">
                <rect x="1" y="1" width="208" height="295" fill="none" stroke="white" strokeWidth="2" strokeDasharray="10 5" />
                <path d="M75,250 C40,240 30,210 40,170 C50,130 80,120 100,120 C130,120 150,130 160,170 C170,210 160,240 125,250 L75,250 Z" fill="none" stroke="white" strokeWidth="2" strokeDasharray="10 5" transform="rotate(10, 105, 148.5)" />
              </svg>
            </div>
          </>
        ) : (
          <canvas id="canvasOutput" className="w-full h-auto" />
        )}
      </div>

      <div className="mt-6 flex gap-4">
        {showCamera && (
          <button onClick={capture} disabled={!cvReady || isProcessing} className="px-8 py-3 bg-blue-600 text-white font-bold rounded-full shadow-lg hover:bg-blue-700 disabled:bg-gray-400 transition-transform transform hover:scale-105">
            {cvReady ? 'Scan My Foot' : 'Loading Tools...'}
          </button>
        )}
      </div>

      {(isProcessing || error || measurements) && (
        <div className="mt-6 w-full p-6 bg-white rounded-xl shadow-md">
          {isProcessing && <p className="text-lg text-center animate-pulse">Analyzing Photo...</p>}
          {error && <p className="text-lg text-center text-red-500">{error}</p>}
          {measurements && (
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-800">Your Results</h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                <div className="p-4 bg-gray-100 rounded-lg">
                  <p className="text-sm text-gray-600">Foot Length</p>
                  <p className="text-2xl font-bold">{measurements.length} mm</p>
                </div>
                <div className="p-4 bg-gray-100 rounded-lg">
                  <p className="text-sm text-gray-600">Foot Width</p>
                  <p className="text-2xl font-bold">{measurements.width} mm</p>
                </div>
              </div>
              {recommendedSize ? (
                <div className="mt-6">
                  <h3 className="text-xl font-semibold">Recommended Shoe Size ({gender === 'male' ? "Men's" : "Women's"})</h3>
                  <div className="mt-2 flex justify-center items-baseline gap-6">
                    <div><span className="text-sm font-bold">US</span> <span className="text-2xl">{recommendedSize.us}</span></div>
                    <div><span className="text-sm font-bold">EU</span> <span className="text-2xl">{recommendedSize.eu}</span></div>
                    <div><span className="text-sm font-bold">UK</span> <span className="text-2xl">{recommendedSize.uk}</span></div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-red-600">Could not determine a shoe size for these measurements.</p>
              )}
            </div>
          )}
          <div className="mt-6 flex justify-center gap-4">
            <button onClick={handleRetake} className="px-6 py-2 bg-gray-200 text-gray-700 font-semibold rounded-full hover:bg-gray-300">
              Measure Again
            </button>
            <button onClick={onReset} className="px-6 py-2 bg-gray-700 text-white font-semibold rounded-full hover:bg-gray-800">
              Start Over
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraComponent;
