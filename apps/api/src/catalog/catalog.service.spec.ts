import { NotFoundException } from "@nestjs/common";
import { In } from "typeorm";
import { CatalogService } from "./catalog.service";

function buildShowsQb(result: unknown) {
  return {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn(async () => result),
    getOne: jest.fn(async () => result),
  };
}

describe("CatalogService venue.active filter", () => {
  it("filters list to published shows at active venues only", async () => {
    const qb = buildShowsQb([{ id: "s1", title: "Live" }]);
    const showtimesRepo = {
      find: jest.fn(async () => []),
    };
    const ticketTypesRepo = {
      find: jest.fn(async () => []),
    };
    const showsRepo = { createQueryBuilder: jest.fn(() => qb) };
    const service = new CatalogService(
      {} as any,
      showsRepo as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const rows = await service.shows();

    expect(qb.where).toHaveBeenCalledWith("show.published = :published", { published: true });
    expect(qb.andWhere).toHaveBeenCalledWith("venue.active = :venueActive", { venueActive: true });
    expect(rows).toEqual([
      {
        id: "s1",
        title: "Live",
        startingPricePaise: null,
        showtimes: [],
        mediaUrls: [],
        mediaUrl: null,
        imageUrl: null,
        coverImageUrl: null,
      },
    ]);
  });

  it("returns 404 detail when show is unpublished or venue inactive", async () => {
    const qb = buildShowsQb(null);
    const showsRepo = { createQueryBuilder: jest.fn(() => qb) };
    const service = new CatalogService({} as any, showsRepo as any, {} as any, {} as any);

    await expect(service.show("missing")).rejects.toBeInstanceOf(NotFoundException);
    expect(qb.andWhere).toHaveBeenCalledWith("venue.active = :venueActive", { venueActive: true });
  });

  it("loads active showtimes/tickets for a show at an active venue", async () => {
    const show = { id: "s1", title: "Live", venue: { id: "v1", active: true } };
    const qb = buildShowsQb(show);
    const showtimesRepo = {
      find: jest.fn(async () => [{ id: "st1", showId: "s1", active: true }]),
    };
    const ticketTypesRepo = {
      find: jest.fn(async () => [{ id: "tt1", showtimeId: "st1", active: true, pricePaise: "10000" }]),
    };
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const detail = await service.show("s1");

    expect(detail).toMatchObject({
      id: "s1",
      startingPricePaise: "10000",
      showtimes: [{ id: "st1", ticketTypes: [{ id: "tt1" }] }],
    });
    expect(showtimesRepo.find).toHaveBeenCalledWith({
      where: { showId: "s1", active: true },
      order: { startsAt: "ASC" },
    });
    expect(ticketTypesRepo.find).toHaveBeenCalledWith({ where: { showtimeId: "st1", active: true } });
  });
});

describe("CatalogService list enrichment", () => {
  it("enriches list with startingPricePaise and active showtimes without N+1", async () => {
    const qb = buildShowsQb([
      { id: "s1", title: "Show One" },
      { id: "s2", title: "Show Two" },
    ]);
    const showtimesRepo = {
      find: jest.fn(async () => [
        {
          id: "st1",
          showId: "s1",
          startsAt: new Date("2026-12-20T18:00:00Z"),
          endsAt: new Date("2026-12-20T20:00:00Z"),
          active: true,
        },
        {
          id: "st2",
          showId: "s1",
          startsAt: new Date("2026-12-21T18:00:00Z"),
          endsAt: null,
          active: true,
        },
        {
          id: "st3",
          showId: "s2",
          startsAt: new Date("2026-12-22T19:00:00Z"),
          endsAt: new Date("2026-12-22T21:00:00Z"),
          active: true,
        },
      ]),
    };
    const ticketTypesRepo = {
      find: jest.fn(async () => [
        { id: "tt1", showtimeId: "st1", active: true, pricePaise: "20000" },
        { id: "tt2", showtimeId: "st1", active: true, pricePaise: "10000" },
        { id: "tt3", showtimeId: "st2", active: true, pricePaise: "15000" },
        { id: "tt4", showtimeId: "st3", active: true, pricePaise: "50000" },
      ]),
    };
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const rows = await service.shows();

    expect(showtimesRepo.find).toHaveBeenCalledTimes(1);
    expect(showtimesRepo.find).toHaveBeenCalledWith({
      where: { showId: In(["s1", "s2"]), active: true },
      order: { startsAt: "ASC" },
    });
    expect(ticketTypesRepo.find).toHaveBeenCalledTimes(1);
    expect(ticketTypesRepo.find).toHaveBeenCalledWith({
      where: { showtimeId: In(["st1", "st2", "st3"]), active: true },
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      id: "s1",
      startingPricePaise: "10000",
      showtimes: [{ id: "st1" }, { id: "st2" }],
    });
    expect(rows[0].showtimes[0]).toMatchObject({
      startsAt: new Date("2026-12-20T18:00:00Z"),
      endsAt: new Date("2026-12-20T20:00:00Z"),
    });
    expect(rows[1]).toMatchObject({
      id: "s2",
      startingPricePaise: "50000",
      showtimes: [{ id: "st3" }],
    });
    // List keeps showtimes lean (no nested ticketTypes) — use startingPricePaise + detail for tickets.
    expect(rows[0].showtimes[0]).not.toHaveProperty("ticketTypes");
  });

  it("omits startingPricePaise as null when show has no active tickets", async () => {
    const qb = buildShowsQb([{ id: "s1", title: "No tickets" }]);
    const showtimesRepo = {
      find: jest.fn(async () => [
        { id: "st1", showId: "s1", startsAt: new Date("2026-12-20T18:00:00Z"), endsAt: null, active: true },
      ]),
    };
    const ticketTypesRepo = {
      find: jest.fn(async () => []),
    };
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const rows = await service.shows();

    expect(rows[0]).toMatchObject({
      id: "s1",
      startingPricePaise: null,
      showtimes: [{ id: "st1" }],
    });
  });

  it("skips ticket query when there are no active showtimes", async () => {
    const qb = buildShowsQb([{ id: "s1", title: "Bare" }]);
    const showtimesRepo = { find: jest.fn(async () => []) };
    const ticketTypesRepo = { find: jest.fn(async () => []) };
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const rows = await service.shows();

    expect(ticketTypesRepo.find).not.toHaveBeenCalled();
    expect(rows[0]).toEqual({
      id: "s1",
      title: "Bare",
      startingPricePaise: null,
      showtimes: [],
      mediaUrls: [],
      mediaUrl: null,
      imageUrl: null,
      coverImageUrl: null,
    });
  });

  it("detail startingPricePaise is min across active tickets (aligned with list)", async () => {
    const show = { id: "s1", title: "Live", venue: { id: "v1", active: true } };
    const qb = buildShowsQb(show);
    const showtimesRepo = {
      find: jest.fn(async () => [
        { id: "st1", showId: "s1", active: true },
        { id: "st2", showId: "s1", active: true },
      ]),
    };
    const ticketTypesRepo = {
      find: jest
        .fn()
        .mockResolvedValueOnce([
          { id: "tt1", showtimeId: "st1", active: true, pricePaise: "30000" },
          { id: "tt2", showtimeId: "st1", active: true, pricePaise: "12000" },
        ])
        .mockResolvedValueOnce([
          { id: "tt3", showtimeId: "st2", active: true, pricePaise: "9000" },
        ]),
    };
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      showtimesRepo as any,
      ticketTypesRepo as any,
    );

    const detail = await service.show("s1");

    expect(detail.startingPricePaise).toBe("9000");
  });

  it("exposes the first stored image as the card image URL", async () => {
    const qb = buildShowsQb([
      {
        id: "s1",
        title: "Live",
        mediaUrls: ["/uploads/first.jpg", "/uploads/second.jpg"],
        mediaUrl: "/uploads/stale.jpg",
      },
    ]);
    const service = new CatalogService(
      {} as any,
      { createQueryBuilder: jest.fn(() => qb) } as any,
      { find: jest.fn(async () => []) } as any,
      { find: jest.fn(async () => []) } as any,
    );

    const rows = await service.shows();

    expect(rows[0]).toMatchObject({
      mediaUrls: ["/uploads/first.jpg", "/uploads/second.jpg"],
      mediaUrl: "/uploads/first.jpg",
      imageUrl: "/uploads/first.jpg",
      coverImageUrl: "/uploads/first.jpg",
    });
  });
});
