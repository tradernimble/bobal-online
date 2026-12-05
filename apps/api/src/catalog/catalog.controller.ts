import { Controller, Get, Param, Query } from "@nestjs/common";
import { CatalogService } from "./catalog.service";

@Controller("catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get("cities") cities() { return this.catalog.cities(); }
  @Get("shows") shows(@Query("city") city?: string, @Query("category") category?: string, @Query("search") search?: string) {
    return this.catalog.shows(city, category, search);
  }
  @Get("shows/:id") show(@Param("id") id: string) { return this.catalog.show(id); }
}
