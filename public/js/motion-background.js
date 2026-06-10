// IBM-Themed Ripple Gradient Background Animation
// Creates a textured ripple effect using IBM color palette
// Optimized with requestAnimationFrame for 60fps performance

class MotionBackground {
    constructor() {
        this.overlay = null;
        this.mouseX = 50;
        this.mouseY = 50;
        this.currentX = 50;
        this.currentY = 50;
        this.targetX = 50;
        this.targetY = 50;
        this.animationFrame = null;
        this.ease = 0.05;
        this.time = 0;
        this.ripples = []; // Store active ripples
    }

    init() {
        this.createGradientOverlay();
        this.setupEventListeners();
        this.animate();
    }

    createGradientOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'motion-gradient-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            pointer-events: none;
            z-index: 0;
            opacity: 1;
        `;
        
        document.body.insertBefore(overlay, document.body.firstChild);
        this.overlay = overlay;
        
        // Ensure content is above overlay
        const container = document.querySelector('.container');
        if (container) {
            container.style.position = 'relative';
            container.style.zIndex = '1';
        }
        
        // Fix backdoor widget positioning
        const backdoor = document.querySelector('.back-door-widget');
        if (backdoor) {
            backdoor.style.position = 'fixed';
            backdoor.style.bottom = '24px';
            backdoor.style.left = '24px';
            backdoor.style.zIndex = '1000';
        }
    }

    setupEventListeners() {
        let lastMoveTime = 0;
        const moveThrottle = 100; // Create ripple every 100ms during movement
        
        document.addEventListener('mousemove', (e) => {
            this.targetX = (e.clientX / window.innerWidth) * 100;
            this.targetY = (e.clientY / window.innerHeight) * 100;
            
            // Create ripple effect on mouse movement
            const now = Date.now();
            if (now - lastMoveTime > moveThrottle) {
                this.createRipple(this.targetX, this.targetY);
                lastMoveTime = now;
            }
        });

        window.addEventListener('resize', () => {
            if (this.overlay) {
                this.overlay.style.width = '100vw';
                this.overlay.style.height = '100vh';
            }
        });
    }

    createRipple(x, y) {
        this.ripples.push({
            x: x,
            y: y,
            radius: 0,
            maxRadius: 600,
            opacity: 0.15,
            speed: 3
        });
        
        // Limit number of active ripples
        if (this.ripples.length > 5) {
            this.ripples.shift();
        }
    }

    lerp(start, end, factor) {
        return start + (end - start) * factor;
    }

    animate() {
        this.time += 0.008;

        // Smooth interpolation
        this.currentX = this.lerp(this.currentX, this.targetX, this.ease);
        this.currentY = this.lerp(this.currentY, this.targetY, this.ease);

        // Wave motion
        const waveX = Math.sin(this.time) * 1.5;
        const waveY = Math.cos(this.time * 0.7) * 1.5;
        const finalX = this.currentX + waveX;
        const finalY = this.currentY + waveY;

        // Update ripples
        this.ripples = this.ripples.filter(ripple => {
            ripple.radius += ripple.speed;
            ripple.opacity = Math.max(0, ripple.opacity - 0.003);
            return ripple.radius < ripple.maxRadius && ripple.opacity > 0;
        });

        if (this.overlay) {
            // Base gradient layers
            let gradients = [
                `radial-gradient(
                    circle 900px at ${finalX}% ${finalY}%,
                    rgba(15, 98, 254, 0.12) 0%,
                    rgba(17, 146, 232, 0.08) 30%,
                    rgba(0, 157, 154, 0.06) 60%,
                    transparent 100%
                )`,
                `radial-gradient(
                    circle 700px at ${100 - finalX}% ${100 - finalY}%,
                    rgba(17, 146, 232, 0.10) 0%,
                    rgba(0, 157, 154, 0.06) 40%,
                    transparent 100%
                )`
            ];

            // Add ripple gradients
            this.ripples.forEach(ripple => {
                gradients.unshift(
                    `radial-gradient(
                        circle ${ripple.radius}px at ${ripple.x}% ${ripple.y}%,
                        rgba(0, 157, 154, ${ripple.opacity}) 0%,
                        rgba(17, 146, 232, ${ripple.opacity * 0.7}) 40%,
                        transparent 70%
                    )`
                );
            });

            this.overlay.style.background = gradients.join(', ');
        }

        this.animationFrame = requestAnimationFrame(() => this.animate());
    }

    destroy() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
        }
        if (this.overlay && this.overlay.parentNode) {
            this.overlay.parentNode.removeChild(this.overlay);
        }
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.motionBackground = new MotionBackground();
        window.motionBackground.init();
    });
} else {
    window.motionBackground = new MotionBackground();
    window.motionBackground.init();
}

// Made with Bob
