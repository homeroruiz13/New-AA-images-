import os
import subprocess
import logging
import time
import psutil
import threading
import sys

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(message)s')
logger = logging.getLogger(__name__)

PHOTOSHOP_EXE = r"C:\Program Files\Adobe\Adobe Photoshop 2025\Photoshop.exe"
SCRIPT_DIR = os.path.abspath(os.path.dirname(__file__))
JSX_SCRIPT = os.path.join(SCRIPT_DIR, "aa_four_mockups_fixed.jsx")
INPUT_TILE = os.path.join(SCRIPT_DIR, "input_tile.png")
LOG_FILE = os.path.join(SCRIPT_DIR, "aa_mockup_log.txt")

def get_photoshop_processes():
    """Get all Photoshop processes"""
    photoshop_processes = []
    for proc in psutil.process_iter(['pid', 'name', 'exe', 'create_time']):
        try:
            if proc.info['name'] and 'photoshop' in proc.info['name'].lower():
                photoshop_processes.append(proc)
            elif proc.info['exe'] and 'photoshop' in proc.info['exe'].lower():
                photoshop_processes.append(proc)
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            pass
    return photoshop_processes

def close_photoshop_processes(timeout=30):
    """Force close all Photoshop processes with timeout"""
    logger.info("🔍 Looking for Photoshop processes to close...")
    
    photoshop_processes = get_photoshop_processes()
    
    if not photoshop_processes:
        logger.info("✅ No Photoshop processes found running")
        return True
    
    logger.info(f"🎯 Found {len(photoshop_processes)} Photoshop process(es)")
    
    # Step 1: Try graceful termination
    for proc in photoshop_processes:
        try:
            logger.info(f"🚪 Gracefully terminating Photoshop PID: {proc.pid}")
            proc.terminate()
        except Exception as e:
            logger.warning(f"⚠️ Could not terminate PID {proc.pid}: {e}")
    
    # Step 2: Wait and check
    start_time = time.time()
    while time.time() - start_time < timeout:
        remaining = get_photoshop_processes()
        if not remaining:
            logger.info("✅ All Photoshop processes terminated gracefully")
            return True
        
        logger.info(f"⏳ Waiting for {len(remaining)} process(es) to close... ({int(timeout - (time.time() - start_time))}s remaining)")
        time.sleep(2)
    
    # Step 3: Force kill remaining processes
    remaining_processes = get_photoshop_processes()
    if remaining_processes:
        logger.info(f"💀 Force killing {len(remaining_processes)} remaining process(es)")
        for proc in remaining_processes:
            try:
                logger.info(f"💀 Force killing Photoshop PID: {proc.pid}")
                proc.kill()
                proc.wait(timeout=5)  # Wait for process to actually die
            except Exception as e:
                logger.warning(f"⚠️ Could not kill PID {proc.pid}: {e}")
        
        time.sleep(3)
    
    # Step 4: Final verification
    final_check = get_photoshop_processes()
    if final_check:
        logger.warning(f"⚠️ {len(final_check)} Photoshop process(es) still running after cleanup")
        for proc in final_check:
            logger.warning(f"   - PID {proc.pid}: {proc.info.get('name', 'Unknown')}")
        return False
    else:
        logger.info("✅ All Photoshop processes successfully closed")
        return True

def monitor_photoshop_process(process, timeout=300):
    """Monitor the Photoshop process and force close if it hangs"""
    def timeout_handler():
        time.sleep(timeout)
        if process.poll() is None:  # Process still running
            logger.warning(f"⏰ Photoshop script timeout after {timeout}s, forcing close...")
            try:
                process.terminate()
                time.sleep(5)
                if process.poll() is None:
                    process.kill()
            except Exception as e:
                logger.error(f"❌ Could not force close hanging process: {e}")
            
            # Also close any Photoshop processes
            close_photoshop_processes(timeout=10)
    
    timeout_thread = threading.Thread(target=timeout_handler)
    timeout_thread.daemon = True
    timeout_thread.start()
    
    return timeout_thread

def wait_for_log_completion(max_wait=60):
    """Wait for the log file to show completion"""
    logger.info("⏳ Waiting for script completion signal in log file...")
    
    start_time = time.time()
    while time.time() - start_time < max_wait:
        if os.path.exists(LOG_FILE):
            try:
                with open(LOG_FILE, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    if "Script Completed" in content or "=== Script Completed ===" in content:
                        logger.info("✅ Script completion detected in log file")
                        return True
                    elif "❌" in content and "failed" in content.lower():
                        logger.warning("⚠️ Error detected in log file")
                        return False
            except Exception as e:
                logger.debug(f"Could not read log file: {e}")
        
        time.sleep(1)
    
    logger.warning(f"⏰ Log completion timeout after {max_wait}s")
    return False

def run_photoshop():
    if not os.path.exists(PHOTOSHOP_EXE):
        raise FileNotFoundError("Photoshop.exe not found: " + PHOTOSHOP_EXE)
    if not os.path.exists(JSX_SCRIPT):
        raise FileNotFoundError("JSX script missing: " + JSX_SCRIPT)
    if not os.path.exists(INPUT_TILE):
        raise FileNotFoundError("Input tile missing: " + INPUT_TILE)

    # Clean up any existing log file
    if os.path.exists(LOG_FILE): 
        os.remove(LOG_FILE)

    # Make sure no Photoshop is running before we start
    logger.info("🧹 Pre-cleaning any existing Photoshop processes...")
    close_photoshop_processes(timeout=15)
    time.sleep(2)

    logger.info("🚀 Starting Photoshop with AA four mockups script...")
    
    # Start Photoshop process
    process = subprocess.Popen(
        [PHOTOSHOP_EXE, '-r', JSX_SCRIPT], 
        stdout=subprocess.PIPE, 
        stderr=subprocess.PIPE,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if sys.platform == "win32" else 0
    )
    
    # Start timeout monitor
    timeout_thread = monitor_photoshop_process(process, timeout=300)  # 5 minute timeout
    
    logger.info(f"📍 Photoshop process started with PID: {process.pid}")
    
    # Wait for the process to complete or timeout
    try:
        stdout, stderr = process.communicate(timeout=300)  # 5 minute timeout
        return_code = process.returncode
        
        logger.info(f"🏁 Photoshop process finished with return code: {return_code}")
        
        if stdout: 
            logger.info("📤 Photoshop stdout:")
            logger.info(stdout.decode(errors='ignore'))
        if stderr: 
            logger.warning("⚠️ Photoshop stderr:")
            logger.warning(stderr.decode(errors='ignore'))
            
    except subprocess.TimeoutExpired:
        logger.warning("⏰ Photoshop process timeout, terminating...")
        process.terminate()
        try:
            stdout, stderr = process.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            stdout, stderr = process.communicate()
    
    # Wait a bit more for any lingering operations
    logger.info("⏳ Waiting for any remaining operations to complete...")
    time.sleep(3)
    
    # Check if script actually completed by looking at log
    script_completed = wait_for_log_completion(max_wait=30)
    
    # Display the log file
    if os.path.exists(LOG_FILE):
        logger.info("📄 === AA MOCKUP LOG START ===")
        with open(LOG_FILE, 'r', encoding='utf-8', errors='ignore') as f:
            for line in f:
                print(line.strip())
        logger.info("📄 === AA MOCKUP LOG END ===")
    else:
        logger.warning("⚠️ Log file not found! Script may have failed before logging.")

    # Now force close Photoshop
    logger.info("🔥 Force closing all Photoshop processes...")
    time.sleep(2)  # Give script a moment to finish cleanup
    
    close_success = close_photoshop_processes(timeout=30)
    
    if close_success and script_completed:
        logger.info("🎉 All done! Script completed successfully and Photoshop has been closed.")
        return True
    elif close_success and not script_completed:
        logger.warning("⚠️ Photoshop closed but script may not have completed successfully.")
        return False
    else:
        logger.warning("⚠️ Some issues occurred. Check Task Manager for remaining processes.")
        return False

if __name__ == "__main__":
    try:
        success = run_photoshop()
        sys.exit(0 if success else 1)
    except Exception as e:
        logger.error(f"❌ Script failed: {e}")
        # Try to close Photoshop even if script failed
        logger.info("🔥 Attempting to close Photoshop after error...")
        close_photoshop_processes()
        sys.exit(1)