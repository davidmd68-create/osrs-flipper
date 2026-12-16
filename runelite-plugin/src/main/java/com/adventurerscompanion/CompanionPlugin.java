package com.adventurerscompanion;

import com.google.gson.Gson;
import com.google.inject.Provides;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.inject.Inject;
import lombok.extern.slf4j.Slf4j;
import net.runelite.api.Client;
import net.runelite.api.GrandExchangeOffer;
import net.runelite.api.Item;
import net.runelite.api.ItemContainer;
import net.runelite.api.events.GameTick;
import net.runelite.api.events.GrandExchangeOfferChanged;
import net.runelite.api.events.ItemContainerChanged;
import net.runelite.api.gameval.InventoryID;
import net.runelite.client.config.ConfigManager;
import net.runelite.client.eventbus.Subscribe;
import net.runelite.client.game.ItemManager;
import net.runelite.client.plugins.Plugin;
import net.runelite.client.plugins.PluginDescriptor;
import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.HttpUrl;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;

/**
 * Read-only companion sync. It never sends input to the game: it only reads your worn items, your bank (when you open it)
 * and your Grand Exchange slots, and posts a small summary to the personal link you paste in the config.
 */
@Slf4j
@PluginDescriptor(
	name = "Adventurer's Companion",
	description = "Read-only sync of your worn gear, bank value and GE offers to your Adventurer's Companion group site",
	tags = {"ge", "bank", "gear", "companion", "clan", "flipping"}
)
public class CompanionPlugin extends Plugin
{
	private static final MediaType JSON = MediaType.parse("application/json; charset=utf-8");
	private static final long MIN_GAP_MS = 30_000;
	private static final int TOP_BANK_ITEMS = 60;

	@Inject
	private Client client;

	@Inject
	private CompanionConfig config;

	@Inject
	private ItemManager itemManager;

	@Inject
	private OkHttpClient http;

	@Inject
	private Gson gson;

	private final Map<String, Long> lastSent = new HashMap<>();
	private final Map<String, Object> pending = new HashMap<>();

	@Provides
	CompanionConfig provideConfig(ConfigManager configManager)
	{
		return configManager.getConfig(CompanionConfig.class);
	}

	@Override
	protected void shutDown()
	{
		pending.clear();
		lastSent.clear();
	}

	@Subscribe
	public void onItemContainerChanged(ItemContainerChanged event)
	{
		if (event.getContainerId() == InventoryID.WORN && config.sendGear())
		{
			queue("GEAR", gear(event.getItemContainer()));
		}
		else if (event.getContainerId() == InventoryID.BANK && config.sendBank())
		{
			queue("BANK", bank(event.getItemContainer()));
		}
	}

	@Subscribe
	public void onGrandExchangeOfferChanged(GrandExchangeOfferChanged event)
	{
		if (config.sendOffers())
		{
			queue("OFFERS", offers());
		}
	}

	@Subscribe
	public void onGameTick(GameTick tick)
	{
		// send anything that was held back by the 30-second limit
		long now = System.currentTimeMillis();
		for (String type : new ArrayList<>(pending.keySet()))
		{
			if (now - lastSent.getOrDefault(type, 0L) >= MIN_GAP_MS)
			{
				send(type, pending.remove(type));
			}
		}
	}

	private void queue(String type, Object body)
	{
		if (body == null)
		{
			return;
		}
		long now = System.currentTimeMillis();
		if (now - lastSent.getOrDefault(type, 0L) >= MIN_GAP_MS)
		{
			pending.remove(type);
			send(type, body);
		}
		else
		{
			pending.put(type, body);
		}
	}

	private Map<String, Object> gear(ItemContainer worn)
	{
		if (worn == null)
		{
			return null;
		}
		List<Map<String, Object>> items = new ArrayList<>();
		for (Item it : worn.getItems())
		{
			if (it.getId() > 0 && it.getQuantity() > 0)
			{
				Map<String, Object> m = new HashMap<>();
				m.put("id", itemManager.canonicalize(it.getId()));
				m.put("q", it.getQuantity());
				items.add(m);
			}
		}
		Map<String, Object> out = new HashMap<>();
		out.put("items", items);
		return out;
	}

	private Map<String, Object> bank(ItemContainer bank)
	{
		if (bank == null)
		{
			return null;
		}
		long total = 0;
		List<Map<String, Object>> items = new ArrayList<>();
		for (Item it : bank.getItems())
		{
			if (it.getId() <= 0 || it.getQuantity() <= 0)
			{
				continue;   // empty slots and placeholders
			}
			int id = itemManager.canonicalize(it.getId());
			long value = (long) itemManager.getItemPrice(id) * it.getQuantity();
			total += value;
			Map<String, Object> m = new HashMap<>();
			m.put("id", id);
			m.put("q", it.getQuantity());
			m.put("v", value);
			items.add(m);
		}
		items.sort(Comparator.comparingLong((Map<String, Object> m) -> (Long) m.get("v")).reversed());
		Map<String, Object> out = new HashMap<>();
		out.put("value", total);
		out.put("count", items.size());
		out.put("top", items.subList(0, Math.min(TOP_BANK_ITEMS, items.size())));
		List<Integer> ids = new ArrayList<>();
		for (Map<String, Object> m : items)
		{
			ids.add((Integer) m.get("id"));
		}
		out.put("ids", ids);   // item ids only (no quantities), so the Gear planner can mark what you own
		return out;
	}

	private Map<String, Object> offers()
	{
		GrandExchangeOffer[] slots = client.getGrandExchangeOffers();
		if (slots == null)
		{
			return null;
		}
		List<Map<String, Object>> list = new ArrayList<>();
		for (int i = 0; i < slots.length; i++)
		{
			GrandExchangeOffer o = slots[i];
			if (o == null || o.getItemId() <= 0)
			{
				continue;
			}
			Map<String, Object> m = new HashMap<>();
			m.put("slot", i);
			m.put("id", o.getItemId());
			m.put("state", o.getState().name());
			m.put("done", o.getQuantitySold());
			m.put("total", o.getTotalQuantity());
			m.put("price", o.getPrice());
			m.put("spent", o.getSpent());
			list.add(m);
		}
		Map<String, Object> out = new HashMap<>();
		out.put("slots", list);
		return out;
	}

	private void send(String type, Object body)
	{
		String link = config.link().trim();
		HttpUrl base = link.isEmpty() ? null : HttpUrl.parse(link);
		if (base == null || !"https".equals(base.scheme()))
		{
			return;   // not set up yet
		}
		lastSent.put(type, System.currentTimeMillis());
		Map<String, Object> payload = new HashMap<>();
		payload.put("type", type);
		payload.put("data", body);
		Request req = new Request.Builder()
			.url(base.newBuilder().addPathSegment("plugin").build())
			.post(RequestBody.create(JSON, gson.toJson(payload)))
			.build();
		http.newCall(req).enqueue(new Callback()
		{
			@Override
			public void onFailure(Call call, IOException e)
			{
				log.debug("Companion sync failed", e);
			}

			@Override
			public void onResponse(Call call, Response response)
			{
				response.close();
			}
		});
	}
}
