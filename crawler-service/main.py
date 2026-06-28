import asyncio
import signal
from loguru import logger
from config import settings
from monitor.logger import setup_logger
from scheduler.jobs import start_scheduler
from scheduler.trigger import listen_for_triggers
from pipeline.redis_publisher import publisher
from server import start_server


async def main() -> None:
    setup_logger(settings.log_level)
    logger.info("Crawler Service starting...")

    await publisher.connect()
    logger.info("Redis Publisher connected")

    scheduler = await start_scheduler()
    trigger_task = asyncio.create_task(listen_for_triggers())
    http_runner = await start_server()

    loop = asyncio.get_event_loop()
    stop_event = asyncio.Event()

    def _shutdown(sig: signal.Signals) -> None:
        logger.info(f"Received signal {sig.name}, shutting down...")
        scheduler.shutdown(wait=False)
        trigger_task.cancel()
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, _shutdown, sig)

    logger.info("Crawler Service running. Press Ctrl+C to stop.")
    await stop_event.wait()

    await http_runner.cleanup()
    await publisher.disconnect()
    logger.info("Crawler Service stopped.")


if __name__ == "__main__":
    asyncio.run(main())
