/**
 * Universal Chrome Extension for Real-Time NSFW Video Filtering
 * Works on ALL websites with video content - Superior University
 * Optimized for maximum compatibility and performance
 */

// Prevent multiple script injections using IIFE
(function() {
    'use strict';
    
    // Check if already loaded
    if (window.UniversalNSFWFilterLoaded) {
        console.log('🔄 Universal NSFW Filter already loaded, skipping duplicate injection');
        return;
    }
    window.UniversalNSFWFilterLoaded = true;

class UniversalVideoProcessor {
    constructor() {
        this.apiEndpoint = 'http://localhost:5000/process-frame-stream';
        this.isProcessing = false;
        this.frameQueue = [];
        this.maxQueueSize = 2; // Reduce queue size for faster processing
        this.processingInterval = null;
        this.frameRate = 6; // Ultra-optimized frame rate for fastest processing
        this.compressionQuality = 0.4; // Lower quality for speed
        this.canvas = null;
        this.ctx = null;
        this.enabled = true;
        
        // Performance tracking
        this.stats = {
            totalFrames: 0,
            processedFrames: 0,
            avgLatency: 0,
            errors: 0,
            startTime: Date.now()
        };
        
        // Adaptive settings based on website
        this.websiteSettings = this.detectWebsiteSettings();
        
        // Performance optimization
        this.lastProcessTime = 0;
        this.skipFrames = 0;
        this.activeOverlays = new Map(); // Track active overlays per video
        
        this.initializeCanvas();
        this.loadSettings();
        this.startProcessing();
    }
    
    detectWebsiteSettings() {
        const hostname = window.location.hostname.toLowerCase();
        
        // Ultra-optimized settings for different websites - maximum speed focus
        if (hostname.includes('youtube')) {
            return { frameRate: 5, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('tiktok')) {
            return { frameRate: 6, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('instagram')) {
            return { frameRate: 4, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('twitch')) {
            return { frameRate: 6, quality: 0.3, queueSize: 1 };
        } else if (hostname.includes('twitter') || hostname.includes('x.com')) {
            return { frameRate: 4, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('facebook')) {
            return { frameRate: 4, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('reddit')) {
            return { frameRate: 3, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('linkedin')) {
            return { frameRate: 3, quality: 0.25, queueSize: 1 };
        } else if (hostname.includes('pornhub') || hostname.includes('xvideos') || hostname.includes('xnxx')) {
            return { frameRate: 8, quality: 0.4, queueSize: 2 }; // Still optimized for adult sites
        } else {
            // Default settings for any website - ultra-optimized for speed
            return { frameRate: 4, quality: 0.25, queueSize: 1 };
        }
    }
    
    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get([
                'enabled', 'apiEndpoint', 'frameRate', 'compressionQuality', 'sensitivity'
            ]);
            
            this.enabled = result.enabled !== false; // Default to true
            this.apiEndpoint = result.apiEndpoint || 'http://localhost:5000/process-frame-stream';
            this.frameRate = result.frameRate || this.websiteSettings.frameRate;
            this.compressionQuality = result.compressionQuality || this.websiteSettings.quality;
            this.sensitivity = result.sensitivity || 0.5;
            
        } catch (error) {
            console.warn('Failed to load settings, using defaults:', error);
        }
    }
    
    initializeCanvas() {
        // Create off-screen canvas for frame capture
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Optimize canvas for performance
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.imageSmoothingQuality = 'low';
    }
    
    async startProcessing() {
        if (!this.enabled) {
            console.log('🔞 Universal NSFW Filter disabled');
            return;
        }
        
        // Find all video elements on the page
        this.observeVideoElements();
        
        // Start processing queue
        this.processingInterval = setInterval(() => {
            this.processFrameQueue();
        }, 1000 / this.frameRate);
        
        console.log(`🎬 Universal NSFW Filter started for ${window.location.hostname}`);
        console.log(`⚙️ Settings: ${this.frameRate}fps, quality: ${this.compressionQuality}, queue: ${this.websiteSettings.queueSize}`);
    }
    
    observeVideoElements() {
        // Find existing video elements
        this.attachToExistingVideos();
        
        // Watch for new video elements (SPA navigation, dynamic content)
        const observer = new MutationObserver((mutations) => {
            let hasNewVideos = false;
            
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.tagName === 'VIDEO') {
                            this.attachToVideo(node);
                            hasNewVideos = true;
                        } else if (node.querySelectorAll) {
                            const videos = node.querySelectorAll('video');
                            if (videos.length > 0) {
                                videos.forEach(video => this.attachToVideo(video));
                                hasNewVideos = true;
                            }
                        }
                    }
                });
            });
            
            // Re-scan if we detected new videos (for complex SPAs)
            if (hasNewVideos) {
                setTimeout(() => this.attachToExistingVideos(), 1000);
            }
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        // Re-scan periodically for dynamic content
        setInterval(() => {
            this.attachToExistingVideos();
        }, 5000);
    }
    
    attachToExistingVideos() {
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
            if (!video.dataset.nsfwProcessorAttached) {
                this.attachToVideo(video);
            }
        });
    }
    
    attachToVideo(videoElement) {
        if (videoElement.dataset.nsfwProcessorAttached) {
            return; // Already attached
        }
        
        videoElement.dataset.nsfwProcessorAttached = 'true';
        
        // Skip tiny videos (likely thumbnails or icons)
        const rect = videoElement.getBoundingClientRect();
        if (rect.width < 100 || rect.height < 75) {
            return;
        }
        
        console.log(`🎯 Attached to video: ${rect.width}x${rect.height} on ${window.location.hostname}`);
        
        // Capture frames periodically
        let lastCaptureTime = 0;
        const captureFrame = () => {
            if (!this.enabled) return;
            
            const now = Date.now();
            if (now - lastCaptureTime < (1000 / this.frameRate)) {
                return; // Rate limiting
            }
            
            lastCaptureTime = now;
            this.captureVideoFrame(videoElement);
        };
        
        // Listen for various video events
        const events = ['play', 'timeupdate', 'seeked', 'loadeddata', 'canplay'];
        events.forEach(event => {
            videoElement.addEventListener(event, captureFrame);
        });
        
        // Fallback: periodic capture when playing
        const intervalId = setInterval(() => {
            if (!videoElement.paused && !videoElement.ended && this.enabled) {
                captureFrame();
            }
        }, 1000 / this.frameRate);
        
        // Cleanup when video is removed
        const cleanupObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.removedNodes.forEach((node) => {
                    if (node === videoElement || (node.contains && node.contains(videoElement))) {
                        clearInterval(intervalId);
                        cleanupObserver.disconnect();
                        console.log('🧹 Cleaned up video processor');
                    }
                });
            });
        });
        
        cleanupObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
    
    captureVideoFrame(videoElement) {
        if (!this.enabled) return;
        
        try {
            if (videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
                return; // Video not ready
            }
            
            // Skip frames if processing is too slow
            const now = Date.now();
            if (now - this.lastProcessTime < (1000 / this.frameRate)) {
                return;
            }
            
            // Set canvas size to match video (with aggressive optimization)
            const maxSize = 320; // Much smaller for faster processing
            const aspectRatio = videoElement.videoWidth / videoElement.videoHeight;
            
            let width, height;
            if (videoElement.videoWidth > videoElement.videoHeight) {
                width = Math.min(maxSize, videoElement.videoWidth);
                height = width / aspectRatio;
            } else {
                height = Math.min(maxSize, videoElement.videoHeight);
                width = height * aspectRatio;
            }
            
            this.canvas.width = width;
            this.canvas.height = height;
            
            // Draw video frame to canvas
            this.ctx.drawImage(videoElement, 0, 0, width, height);
            
            // Convert to base64 with aggressive compression
            const frameData = this.canvas.toDataURL('image/jpeg', this.compressionQuality);
            const base64Frame = frameData.split(',')[1]; // Remove data:image/jpeg;base64,
            
            // Add to processing queue if not full (priority to newer frames)
            if (this.frameQueue.length >= this.websiteSettings.queueSize) {
                this.frameQueue.shift(); // Remove oldest frame
            }
            
            this.frameQueue.push({
                frameData: base64Frame,
                videoElement: videoElement,
                timestamp: now,
                frameId: `${now}_${Math.random().toString(36).substr(2, 5)}`,
                website: window.location.hostname,
                originalSize: { width: videoElement.videoWidth, height: videoElement.videoHeight }
            });
            
            this.stats.totalFrames++;
            this.lastProcessTime = now;
            
        } catch (error) {
            console.error('Frame capture error:', error);
            this.stats.errors++;
        }
    }
    
    async processFrameQueue() {
        if (this.isProcessing || this.frameQueue.length === 0 || !this.enabled) {
            return;
        }
        
        this.isProcessing = true;
        
        const frameItem = this.frameQueue.shift();
        const startTime = Date.now();
        
        try {
            // Send frame to API with timeout
            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    frame: frameItem.frameData,
                    frame_id: frameItem.frameId,
                    confidence: this.sensitivity || 0.5,
                    website: frameItem.website,
                    fast_mode: true // Enable fast processing mode
                }),
                signal: AbortSignal.timeout(2000) // Reduce timeout to 2 seconds
            });
            
            if (!response.ok) {
                throw new Error(`API request failed: ${response.status}`);
            }
            
            const result = await response.json();
            const latency = Date.now() - startTime;
            
            // Apply processed frame only if NSFW content was detected and processed
            if (result.processed && result.frame && latency < 800) {
                this.applyBlurredFrame(frameItem.videoElement, result.frame, frameItem.originalSize);
            }
            
            // Update statistics
            this.updateStats(latency);
            this.stats.processedFrames++;
            
            // Adaptive performance: reduce frame rate if processing is slow
            if (latency > 300) {
                this.frameRate = Math.max(3, this.frameRate * 0.8);
            } else if (latency < 100) {
                this.frameRate = Math.min(this.websiteSettings.frameRate, this.frameRate * 1.1);
            }
            
        } catch (error) {
            console.error('Frame processing error:', error);
            this.stats.errors++;
            
            // Implement exponential backoff for failed requests
            if (error.name === 'AbortError' || error.message.includes('network')) {
                this.frameRate = Math.max(2, this.frameRate * 0.5);
                setTimeout(() => {
                    this.frameRate = this.websiteSettings.frameRate;
                }, 10000); // Reset after 10 seconds
            }
        } finally {
            this.isProcessing = false;
        }
    }
    
    applyBlurredFrame(videoElement, processedFrameBase64, originalSize) {
        try {
            const videoId = videoElement.dataset.nsfwVideoId || this.generateVideoId(videoElement);
            if (!videoElement.dataset.nsfwVideoId) {
                videoElement.dataset.nsfwVideoId = videoId;
            }
            
            // Remove existing overlay for this video
            this.removeOverlay(videoId);
            
            // Create new overlay
            const overlay = document.createElement('canvas');
            overlay.classList.add('nsfw-overlay');
            overlay.dataset.videoId = videoId;
            overlay.style.cssText = `
                position: absolute !important;
                pointer-events: none !important;
                z-index: 999999 !important;
                border-radius: inherit !important;
                image-rendering: pixelated !important;
                object-fit: cover !important;
            `;
            
            // Get video container
            const videoContainer = this.getVideoContainer(videoElement);
            
            // Position and size overlay to match video exactly
            this.updateOverlayPosition(videoElement, overlay);
            
            // Draw processed frame to overlay
            const overlayCtx = overlay.getContext('2d');
            const img = new Image();
            img.onload = () => {
                try {
                    overlayCtx.drawImage(img, 0, 0, overlay.width, overlay.height);
                    
                    // Store overlay reference
                    this.activeOverlays.set(videoId, {
                        overlay: overlay,
                        videoElement: videoElement,
                        lastUpdate: Date.now()
                    });
                    
                    // Auto-remove overlay after 3 seconds to prevent stale content
                    setTimeout(() => {
                        this.removeOverlay(videoId);
                    }, 3000);
                    
                } catch (drawError) {
                    console.error('Error drawing overlay:', drawError);
                    overlay.remove();
                }
            };
            img.onerror = () => {
                console.error('Error loading processed frame');
                overlay.remove();
            };
            img.src = `data:image/jpeg;base64,${processedFrameBase64}`;
            
            // Add overlay to container
            videoContainer.appendChild(overlay);
            
            // Update overlay position on video resize/move
            this.setupOverlayTracking(videoElement, overlay);
            
        } catch (error) {
            console.error('Error applying blurred frame:', error);
        }
    }
    
    generateVideoId(videoElement) {
        // Generate unique ID for video element
        return `nsfw_video_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    getVideoContainer(videoElement) {
        // Find the best container for the overlay
        let container = videoElement.parentElement;
        
        // Look for a positioned container
        while (container && container !== document.body) {
            const style = window.getComputedStyle(container);
            if (style.position === 'relative' || style.position === 'absolute' || style.position === 'fixed') {
                break;
            }
            container = container.parentElement;
        }
        
        // If no positioned container found, use video's direct parent
        if (!container || container === document.body) {
            container = videoElement.parentElement;
            // Make container relative if needed
            if (window.getComputedStyle(container).position === 'static') {
                container.style.position = 'relative';
            }
        }
        
        return container;
    }
    
    updateOverlayPosition(videoElement, overlay) {
        const videoRect = videoElement.getBoundingClientRect();
        const containerRect = overlay.parentElement.getBoundingClientRect();
        
        // Calculate relative position
        const relativeTop = videoRect.top - containerRect.top;
        const relativeLeft = videoRect.left - containerRect.left;
        
        // Set overlay dimensions and position
        overlay.width = videoRect.width;
        overlay.height = videoRect.height;
        overlay.style.width = `${videoRect.width}px`;
        overlay.style.height = `${videoRect.height}px`;
        overlay.style.top = `${relativeTop}px`;
        overlay.style.left = `${relativeLeft}px`;
    }
    
    setupOverlayTracking(videoElement, overlay) {
        // Track video position changes
        const updatePosition = () => {
            if (overlay.parentElement && videoElement.isConnected) {
                this.updateOverlayPosition(videoElement, overlay);
            }
        };
        
        // Use ResizeObserver for efficient tracking
        if (window.ResizeObserver) {
            const resizeObserver = new ResizeObserver(updatePosition);
            resizeObserver.observe(videoElement);
            
            // Store observer for cleanup
            overlay.dataset.resizeObserver = 'active';
            overlay._resizeObserver = resizeObserver;
        }
        
        // Fallback: periodic position updates
        const positionInterval = setInterval(updatePosition, 100);
        overlay._positionInterval = positionInterval;
        
        // Cleanup when overlay is removed
        overlay.addEventListener('removed', () => {
            if (overlay._resizeObserver) {
                overlay._resizeObserver.disconnect();
            }
            if (overlay._positionInterval) {
                clearInterval(overlay._positionInterval);
            }
        });
    }
    
    removeOverlay(videoId) {
        const overlayData = this.activeOverlays.get(videoId);
        if (overlayData && overlayData.overlay) {
            const overlay = overlayData.overlay;
            
            // Trigger cleanup event
            overlay.dispatchEvent(new Event('removed'));
            
            // Remove from DOM
            if (overlay.parentElement) {
                overlay.parentElement.removeChild(overlay);
            }
            
            // Remove from tracking
            this.activeOverlays.delete(videoId);
        }
    }
    
    updateStats(latency) {
        // Update rolling average latency
        const alpha = 0.1; // Smoothing factor
        this.stats.avgLatency = this.stats.avgLatency * (1 - alpha) + latency * alpha;
    }
    
    getStats() {
        const runtime = (Date.now() - this.stats.startTime) / 1000;
        return {
            ...this.stats,
            successRate: this.stats.totalFrames > 0 ? 
                ((this.stats.processedFrames / this.stats.totalFrames) * 100).toFixed(1) + '%' : '0%',
            avgLatency: Math.round(this.stats.avgLatency) + 'ms',
            runtime: Math.round(runtime) + 's',
            website: window.location.hostname,
            enabled: this.enabled,
            frameRate: this.frameRate
        };
    }
    
    setEnabled(enabled) {
        this.enabled = enabled;
        if (enabled) {
            this.startProcessing();
        } else {
            // Remove all overlays when disabled
            document.querySelectorAll('.nsfw-overlay').forEach(overlay => {
                overlay.remove();
            });
        }
        
        // Save setting
        chrome.storage.sync.set({ enabled: enabled });
    }
    
    updateSettings(settings) {
        if (settings.frameRate) this.frameRate = settings.frameRate;
        if (settings.compressionQuality) this.compressionQuality = settings.compressionQuality;
        if (settings.sensitivity) this.sensitivity = settings.sensitivity;
        if (settings.apiEndpoint) this.apiEndpoint = settings.apiEndpoint;
        
        // Save settings
        chrome.storage.sync.set(settings);
    }
    
    stop() {
        this.enabled = false;
        if (this.processingInterval) {
            clearInterval(this.processingInterval);
            this.processingInterval = null;
        }
        
        // Remove all overlays
        document.querySelectorAll('.nsfw-overlay').forEach(overlay => {
            overlay.remove();
        });
        
        console.log('🛑 Universal NSFW Filter stopped');
    }
}

// Initialize the processor
let videoProcessor = null;

function initializeUniversalNSFWFilter() {
    // Prevent duplicate initialization
    if (window.UniversalNSFWFilterInitialized) {
        console.log('🔄 Universal NSFW Filter already initialized, skipping');
        return;
    }
    
    // Skip certain domains that shouldn't be processed
    const skipDomains = [
        'chrome-extension://',
        'moz-extension://',
        'about:',
        'chrome://',
        'edge://',
        'localhost',
        '127.0.0.1'
    ];
    
    const currentUrl = window.location.href.toLowerCase();
    if (skipDomains.some(domain => currentUrl.includes(domain))) {
        return;
    }
    
    // Stop existing processor if any
    if (videoProcessor) {
        videoProcessor.stop();
    }
    
    videoProcessor = new UniversalVideoProcessor();
    window.UniversalNSFWFilterInitialized = true;
    
    console.log(`🔞 Universal NSFW Filter initialized for ${window.location.hostname}`);
}

// Auto-initialize when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeUniversalNSFWFilter);
} else {
    // Only initialize if not already done
    if (!window.UniversalNSFWFilterInitialized) {
        initializeUniversalNSFWFilter();
    }
}

// Handle SPA navigation and page changes
let lastUrl = location.href;
const urlObserver = new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
        lastUrl = url;
        console.log(`🔄 Navigation detected: ${url}`);
        
        // Reset initialization flag for new pages
        window.UniversalNSFWFilterInitialized = false;
        
        setTimeout(initializeUniversalNSFWFilter, 1000); // Reinitialize after navigation
    }
});

urlObserver.observe(document, { subtree: true, childList: true });

// Listen for popstate events (back/forward navigation)
window.addEventListener('popstate', () => {
    window.UniversalNSFWFilterInitialized = false;
    setTimeout(initializeUniversalNSFWFilter, 500);
});

// Listen for hash changes
window.addEventListener('hashchange', () => {
    window.UniversalNSFWFilterInitialized = false;
    setTimeout(initializeUniversalNSFWFilter, 500);
});

// Expose API for popup and debugging
if (!window.UniversalNSFWFilter) {
    window.UniversalNSFWFilter = {
        getStats: () => videoProcessor?.getStats() || {},
        setEnabled: (enabled) => videoProcessor?.setEnabled(enabled),
        updateSettings: (settings) => videoProcessor?.updateSettings(settings),
        restart: () => {
            window.UniversalNSFWFilterInitialized = false;
            initializeUniversalNSFWFilter();
        },
        stop: () => videoProcessor?.stop(),
        getProcessor: () => videoProcessor
    };
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'PING') {
        sendResponse({ pong: true });
    } else if (request.type === 'GET_STATS') {
        sendResponse(window.UniversalNSFWFilter.getStats());
    } else if (request.type === 'SET_ENABLED') {
        window.UniversalNSFWFilter.setEnabled(request.enabled);
        sendResponse({ success: true });
    } else if (request.type === 'UPDATE_SETTINGS') {
        window.UniversalNSFWFilter.updateSettings(request.settings);
        sendResponse({ success: true });
    } else if (request.type === 'RESTART_PROCESSOR') {
        window.UniversalNSFWFilter.restart();
        sendResponse({ success: true });
    }
});

console.log('🌐 Universal NSFW Filter content script loaded for', window.location.hostname);

})(); // End of IIFE
