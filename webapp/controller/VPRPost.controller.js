sap.ui.define([
    "sap/ui/core/mvc/Controller",
     "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, MessageBox , MessageToast) {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.VPRPost", {

        onInit: function () {
            var oUIModel = new sap.ui.model.json.JSONModel({
                showExtraColumns: false
            });
            this.getView().setModel(oUIModel, "ui");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onToggleColumns: function () {
            var oUIModel = this.getView().getModel("ui");
            var bCurrent = oUIModel.getProperty("/showExtraColumns");
            oUIModel.setProperty("/showExtraColumns", !bCurrent);
        },

        onExecute: function () {

            var that = this;
            var oView = this.getView();
            var sNumber = this.byId("_IDGenInput1").getValue();

            if (!sNumber) {
                MessageToast.show("Enter VPR Number");
                return;
            }

            oView.setBusy(true);

            var aFilters = [new sap.ui.model.Filter("VPRNO", "EQ", sNumber)];

            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: aFilters,
                success: function (oData) {
                    var results = oData.results || [];

                    results = results.filter(function(item){
                        return item.ParkInvoiceNo && item.ParkInvoiceNo !== "";
                    });

                     var oTotals = {
                        VPRNO: "Total",
                        GRNQty: 0,
                        MIROQTY: 0,
                        PurRetQty: 0,
                        // NewPrice: 0,
                        // PriceDiff: 0,
                        DeltaAmt: 0,
                        InvAmtwoTax: 0,
                        TotalInvAmt: 0
                    };

                    results.forEach(function (item) {
                        oTotals.GRNQty += Number(item.GRNQty) || 0;
                        oTotals.MIROQTY += Number(item.MIROQTY) || 0;
                        oTotals.PurRetQty += Number(item.PurRetQty) || 0;
                        // oTotals.NewPrice += Number(item.NewPrice) || 0;
                        // oTotals.PriceDiff += Number(item.PriceDiff) || 0;
                        oTotals.DeltaAmt += Number(item.DeltaAmt) || 0;
                        oTotals.InvAmtwoTax += Number(item.InvAmtwoTax) || 0;
                        oTotals.TotalInvAmt += Number(item.TotalInvAmt) || 0;
                    });

                    oTotals.isTotal = true;
                    results.push(oTotals);

                    var oModel = new sap.ui.model.json.JSONModel();
                    oModel.setData({vprData: results});
                    that.getView().setModel(oModel, "vprViewModel");
                    oView.setBusy(false);
                },
                error: function () {
                    MessageToast.show("Error loading data");
                    oView.setBusy(false);
                }
            });
        },

        formatDecimal: function(value) {
            return value ? Number(value).toFixed(3) : "0.000";
        },

        ApproveRecords: function () {

            var that = this;
            var oView = this.getView();
            var oModel = this.getView().getModel("YY1_NEWVPRCBO_CDS");

            var sNumber = this.byId("_IDGenInput1").getValue();

            if (!sNumber) {
                MessageToast.show("Enter VPR Number");
                return;
            }

            oView.setBusy(true);

            var aFilters = [new sap.ui.model.Filter("VPRNO", "EQ", sNumber)];

            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: aFilters,
                success: function (oData) {

                    var results = oData.results || [];

                    results = results.filter(function(item){
                        return item.ParkInvoiceNo && item.ParkInvoiceNo !== "";
                    });

            var aPromises = [];

            results.forEach(function (item) {

                var sPath = "/YY1_NEWVPRCBO(guid'" + item.SAP_UUID + "')";

                var payload = {
                    PostApproved: "true"
                };

                var p = new Promise(function (resolve, reject) {

                    oModel.update(sPath, payload, {
                        success: function (oData) {
                            resolve(oData);
                        },
                        error: function (oError) {
                            reject(oError);
                        }
                    });

                });

                aPromises.push(p);
            });

            Promise.allSettled(aPromises).then(function (results) {
                oView.setBusy(false);
                var successCount = results.filter(r => r.status === "fulfilled").length;
                var failCount = results.filter(r => r.status === "rejected").length;
                    if (failCount > 0) {
                        MessageBox.error("Some records failed to update");
                    } else {
                        MessageToast.show("Approved Successfully");
                        // MessageToast.show(successCount + " Records Approved Successfully");
                    }
                });
                },
                error: function () {
                    oView.setBusy(false);
                }
            });
        },

        OnPost: function () {

            var that = this;
            var oView = this.getView();
            var aData = oView.getModel("vprViewModel").getProperty("/vprData");
            var oModel = oView.getModel("API_SUPPLIERINVOICE_PROCESS_SRV");

            var aAlreadyApproved = aData.filter(function(row){
                return row.PostApproved === "true";
            });

            if (aAlreadyApproved.length > 0) {
                var aVprNos = [...new Set(aAlreadyApproved.map(item => item.VPRNO))];
                MessageBox.error("VPR No Alredy Post " + aVprNos.join(", "));
                return;
            }

            oModel.setUseBatch(false);

            oView.setBusy(true);

            var aValidData = aData.filter(function (row) {
                return row.VPRNO !== "Total" && row.ParkInvoiceNo;
            });

            aValidData.forEach(function (item) {

                oModel.callFunction("/Post", {
                    method: "POST",
                    urlParameters: {
                        SupplierInvoice: item.ParkInvoiceNo,
                        FiscalYear: item.FiscalYear
                    },
                    success: function () {
                        MessageBox.success("Park Invoice " + item.ParkInvoiceNo + " Posted");
                        that.ApproveRecords();
                    }
                });
            });
            oView.setBusy(false);
        }
    });
});