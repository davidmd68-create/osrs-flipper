package com.adventurerscompanion;

import net.runelite.client.config.Config;
import net.runelite.client.config.ConfigGroup;
import net.runelite.client.config.ConfigItem;

@ConfigGroup("adventurerscompanion")
public interface CompanionConfig extends Config
{
	@ConfigItem(
		keyName = "link",
		name = "Your personal link",
		description = "The personal link from your group's Adventurer's Companion site (the same one you use for Dink). Your gear, bank value and GE offers are sent to this address.",
		secret = true,
		position = 1
	)
	default String link()
	{
		return "";
	}

	@ConfigItem(
		keyName = "sendGear",
		name = "Send worn gear",
		description = "So the Gear planner knows what you already own",
		position = 2
	)
	default boolean sendGear()
	{
		return true;
	}

	@ConfigItem(
		keyName = "sendBank",
		name = "Send bank value",
		description = "Total bank value and your most valuable items, when you open your bank",
		position = 3
	)
	default boolean sendBank()
	{
		return true;
	}

	@ConfigItem(
		keyName = "sendOffers",
		name = "Send GE offers",
		description = "Your Grand Exchange slots, so the site can show live offer progress",
		position = 4
	)
	default boolean sendOffers()
	{
		return true;
	}
}
