'use client'

import { useRef, useState, useEffect } from 'react'
import * as tf from '@tensorflow/tfjs'
import * as mobilenet from '@tensorflow-models/mobilenet'
import * as cocoSsd from '@tensorflow-models/coco-ssd'

export default function DiseaseDetector() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [model, setModel] = useState<mobilenet.MobileNet | null>(null)
  const [cocoModel, setCocoModel] = useState<cocoSsd.ObjectDetection | null>(null)
  const [predictions, setPredictions] = useState<any[]>([])
  const [diseaseResult, setDiseaseResult] = useState<string>('')

  useEffect(() => {
    loadModels()
  }, [])

  const loadModels = async () => {
    await tf.ready()
    const mobilenetModel = await mobilenet.load()
    const cocoModel = await cocoSsd.load()
    setModel(mobilenetModel)
    setCocoModel(cocoModel)
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        setIsStreaming(true)
      }
    } catch (error) {
      console.error('Error accessing camera:', error)
    }
  }

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => track.stop())
      setIsStreaming(false)
    }
  }

  const detectFromVideo = async () => {
    if (!model || !cocoModel || !videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    // Object detection
    const objects = await cocoModel.detect(video)
    const plantObjects = objects.filter(obj => 
      obj.class === 'plant' || obj.class === 'flower' || obj.class === 'tree' || obj.class === 'fruit'
    )

    // Classification
    const predictions = await model.classify(video)
    setPredictions(predictions)

    // Simple disease detection logic (placeholder)
    const diseasePredictions = predictions.filter(pred => 
      pred.className.toLowerCase().includes('leaf') || 
      pred.className.toLowerCase().includes('plant') ||
      pred.className.toLowerCase().includes('disease') ||
      pred.className.toLowerCase().includes('spot') ||
      pred.className.toLowerCase().includes('rust')
    )

    if (diseasePredictions.length > 0) {
      setDiseaseResult(`Potential disease detected: ${diseasePredictions[0].className} (${(diseasePredictions[0].probability * 100).toFixed(2)}% confidence)`)
    } else {
      setDiseaseResult('No disease detected. Plant appears healthy.')
    }

    // Draw bounding boxes
    ctx.drawImage(video, 0, 0)
    plantObjects.forEach(obj => {
      ctx.strokeStyle = '#00FF00'
      ctx.lineWidth = 2
      ctx.strokeRect(obj.bbox[0], obj.bbox[1], obj.bbox[2], obj.bbox[3])
      ctx.fillStyle = '#00FF00'
      ctx.fillText(`${obj.class} ${Math.round(obj.score * 100)}%`, obj.bbox[0], obj.bbox[1] - 5)
    })
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && canvasRef.current) {
      const img = new Image()
      img.onload = async () => {
        const canvas = canvasRef.current!
        const ctx = canvas.getContext('2d')!
        canvas.width = img.width
        canvas.height = img.height
        ctx.drawImage(img, 0, 0)

        if (model && cocoModel) {
          // Similar detection logic for image
          const objects = await cocoModel.detect(img)
          const predictions = await model.classify(img)
          setPredictions(predictions)

          const diseasePredictions = predictions.filter(pred => 
            pred.className.toLowerCase().includes('leaf') || 
            pred.className.toLowerCase().includes('plant') ||
            pred.className.toLowerCase().includes('disease') ||
            pred.className.toLowerCase().includes('spot') ||
            pred.className.toLowerCase().includes('rust')
          )

          if (diseasePredictions.length > 0) {
            setDiseaseResult(`Potential disease detected: ${diseasePredictions[0].className} (${(diseasePredictions[0].probability * 100).toFixed(2)}% confidence)`)
          } else {
            setDiseaseResult('No disease detected. Plant appears healthy.')
          }

          // Draw on canvas
          objects.forEach(obj => {
            ctx.strokeStyle = '#00FF00'
            ctx.lineWidth = 2
            ctx.strokeRect(obj.bbox[0], obj.bbox[1], obj.bbox[2], obj.bbox[3])
            ctx.fillStyle = '#00FF00'
            ctx.fillText(`${obj.class} ${Math.round(obj.score * 100)}%`, obj.bbox[0], obj.bbox[1] - 5)
          })
        }
      }
      img.src = URL.createObjectURL(file)
    }
  }

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isStreaming) {
      interval = setInterval(detectFromVideo, 1000) // Detect every second
    }
    return () => clearInterval(interval)
  }, [isStreaming, model, cocoModel])

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold mb-4">Disease Detection</h2>
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <button
            onClick={isStreaming ? stopCamera : startCamera}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded"
          >
            {isStreaming ? 'Stop Camera' : 'Start Camera'}
          </button>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            ref={fileInputRef}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded"
          >
            Upload Image
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full border rounded"
            style={{ display: isStreaming ? 'block' : 'none' }}
          />
          <canvas
            ref={canvasRef}
            className="w-full border rounded"
            style={{ display: !isStreaming ? 'block' : 'none' }}
          />
        </div>

        <div>
          <h3 className="text-xl font-semibold mb-4">Results</h3>
          <div className="bg-gray-50 p-4 rounded">
            <p className="mb-2"><strong>Disease Status:</strong></p>
            <p className="text-lg">{diseaseResult || 'Analyzing...'}</p>
          </div>
          <div className="mt-4">
            <p className="mb-2"><strong>Predictions:</strong></p>
            <ul className="list-disc list-inside">
              {predictions.slice(0, 5).map((pred, index) => (
                <li key={index}>
                  {pred.className}: {(pred.probability * 100).toFixed(2)}%
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}